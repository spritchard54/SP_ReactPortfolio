import express from "express";
import vinylRecords from "../src/data/vinylRecords.json" with { type: "json" };

const app = express();
const PORT = 3001;

app.use(express.json());

let albums = structuredClone(vinylRecords);

console.log(`Total vinyl records ${albums.length}`);

app.get("/api/health", (req, res) =>
  res.json({ status: "ok", message: "Vinyl API is running" }),
);

app.get("/api/albums", (req, res) => {
  res.json(albums);
});

app.get("/api/albums/:slug", (req, res) => {
  const slug = req.params.slug;
  const selectedAlbum = albums.find((album) => album.slug === slug);
  if (!selectedAlbum) {
    return res.status(404).json({ message: "Album not found" });
  }
  res.json(selectedAlbum);
});

app.post("/api/albums", (req, res) => {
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
  const duplicateSlug = albums.some((album) => album.slug === newAlbum.slug);
  if (duplicateSlug) {
    return res.status(409).json({ message: "Album slug already exists" });
  }
  albums.push(newAlbum);
  console.log(`Total vinyl records: ${albums.length}`);
  res.status(201).json(newAlbum);
});

app.patch("/api/albums/:slug", (req, res) => {
  const slug = req.params.slug;
  const selectedAlbum = albums.find((album) => album.slug === slug);
  if (!selectedAlbum) {
    return res.status(404).json({ message: "Album not found" });
  }
  const updates = req.body;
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

  Object.assign(selectedAlbum, updates);
  res.status(200).json(selectedAlbum);
});

app.delete("/api/albums/:slug", (req, res) => {
  const slug = req.params.slug;
  const selectedAlbum = albums.find((album) => album.slug === slug);
  if (!selectedAlbum) {
    return res.status(404).json({ message: "Album not found" });
  }
  albums = albums.filter((album) => album.slug !== selectedAlbum.slug);
  console.log(`Total vinyl records ${albums.length}`);
  res.status(200).json({ message: "Album deleted successfully" });
});

app.listen(PORT, () =>
  console.log(`Server is running on http://localhost:${PORT}`),
);
