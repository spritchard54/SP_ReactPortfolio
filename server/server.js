import { MongoClient } from "mongodb";
import express from "express";
import process from "node:process";
import cors from "cors";

const PORT = process.env.PORT || 3001;
const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN;
const NODE_ENV = process.env.NODE_ENV;
const ALLOW_WRITE_OPERATIONS =
  process.env.ALLOW_WRITE_OPERATIONS === "true" && NODE_ENV === "development";

if (!MONGODB_URI) {
  throw new Error("MONGODB_URI is required.");
}
if (!MONGODB_DB_NAME) {
  throw new Error("MONGODB_DB_NAME is required.");
}
if (!CLIENT_ORIGIN) {
  throw new Error("CLIENT_ORIGIN is required.");
}
if (!NODE_ENV) {
  throw new Error("NODE_ENV is required.");
}

const validEnvironments = ["development", "production"];

if (!validEnvironments.includes(NODE_ENV)) {
  throw new Error("NODE_ENV must be development or production.");
}

const client = new MongoClient(MONGODB_URI);

const connectDB = async () => {
  try {
    await client.connect();
    const db = client.db(MONGODB_DB_NAME);
    await db.command({ ping: 1 });
    console.log(`Successfully connected to MongoDB: ${MONGODB_DB_NAME}`);
    return db;
  } catch (error) {
    console.error("Failed to connect to MongoDB");
    throw error;
  }
};

const app = express();

app.use(express.json());

app.use(
  cors({
    origin: CLIENT_ORIGIN,
  }),
);

app.use((req, res, next) => {
  const writeMethods = ["POST", "PUT", "PATCH", "DELETE"];

  const isWriteOperation = writeMethods.includes(req.method);

  if (isWriteOperation && !ALLOW_WRITE_OPERATIONS) {
    return res.status(403).json({
      message: "Write operations are disabled.",
    });
  }

  next();
});

app.get("/api/health", (req, res) =>
  res.json({ status: "ok", message: "Vinyl API is running" }),
);

app.get("/api/albums", async (req, res) => {
  try {
    const allAlbums = await albumsCollection.find().toArray();
    res.json(allAlbums);
  } catch (error) {
    console.error("GET all albums failed:", error);
    res.status(500).json({ message: "Could not retrieve albums." });
  }
});

app.get("/api/albums/:slug", async (req, res) => {
  try {
    const slug = req.params.slug;
    const selectedAlbum = await albumsCollection.findOne({ slug: slug });
    if (!selectedAlbum) {
      return res.status(404).json({ message: "Album not found" });
    }
    res.json(selectedAlbum);
  } catch (error) {
    console.error("GET album by slug failed:", error);
    res.status(500).json({ message: "Could not retrieve the selected album." });
  }
});

app.post("/api/albums", async (req, res) => {
  try {
    const newAlbum = req.body;
    if (
      !newAlbum ||
      typeof newAlbum.artist !== "string" ||
      newAlbum.artist.trim() === "" ||
      typeof newAlbum.albumName !== "string" ||
      newAlbum.albumName.trim() === "" ||
      typeof newAlbum.slug !== "string" ||
      newAlbum.slug.trim() === ""
    ) {
      return res
        .status(400)
        .json({ message: "Artist, album name and slug are required" });
    }
    const duplicateSlug = await albumsCollection.findOne({
      slug: newAlbum.slug,
    });
    if (duplicateSlug) {
      return res.status(409).json({ message: "Album slug already exists" });
    }
    const result = await albumsCollection.insertOne(newAlbum);
    console.log(
      `Total vinyl records: ${await albumsCollection.countDocuments()}`,
    );
    res.status(201).json({ ...newAlbum, _id: result.insertedId });
  } catch {
    res.status(500).json({ message: "Failed to create new album." });
  }
});

app.patch("/api/albums/:slug", async (req, res) => {
  try {
    const slug = req.params.slug;
    const selectedAlbum = await albumsCollection.findOne({ slug });

    if (!selectedAlbum) {
      return res.status(404).json({ message: "Album not found" });
    }
    const updates = req.body;
    if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
      return res.status(400).json({
        message: "Updates is missing, null, an array, or not an object.",
      });
    }
    if (
      (updates.artist !== undefined &&
        (typeof updates.artist !== "string" || updates.artist.trim() === "")) ||
      (updates.albumName !== undefined &&
        (typeof updates.albumName !== "string" ||
          updates.albumName.trim() === ""))
    ) {
      return res
        .status(400)
        .json({ message: "Artist and album name must be nonempty strings" });
    }

    const allowedUpdates = {};

    if (updates.artist !== undefined) {
      allowedUpdates.artist = updates.artist;
    }
    if (updates.albumName !== undefined) {
      allowedUpdates.albumName = updates.albumName;
    }
    if (Object.keys(allowedUpdates).length === 0) {
      return res.status(400).json({ message: "No valid fields to update" });
    }
    const result = await albumsCollection.updateOne(
      { slug },
      { $set: allowedUpdates },
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "Album not found" });
    }
    const updatedAlbum = await albumsCollection.findOne({ slug });
    res.status(200).json(updatedAlbum);
  } catch (error) {
    console.error("There was a problem", error);
    res.status(500).json({ message: "The album could not be updated" });
  }
});

app.delete("/api/albums/:slug", async (req, res) => {
  try {
    const slug = req.params.slug;
    const result = await albumsCollection.deleteOne({ slug });
    if (result.deletedCount === 0) {
      return res.status(404).json({ message: "Album not found" });
    }
    res.status(200).json({ message: "Album deleted successfully" });
  } catch (error) {
    console.error("Album could not be deleted", error);
    res.status(500).json({ message: "Could not delete the selected album." });
  }
});

const db = await connectDB();
const albumsCollection = db.collection("albums");
const documentCount = await albumsCollection.countDocuments();

console.log(`MongoDB album count: ${documentCount}`);

app.listen(PORT, () =>
  console.log(`Server is running on http://localhost:${PORT}`),
);
