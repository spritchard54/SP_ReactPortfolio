import express from "express";
import vinylRecords from "../src/data/vinylRecords.json" with { type: "json" };

const app = express();
const PORT = 3001;

console.log(`Total vinyl records ${vinylRecords.length}`);

app.get("/api/health", (req, res) =>
  res.json({ status: "ok", message: "Vinyl API is running" }),
);

app.get("/api/albums", (req, res) => {
  res.json(vinylRecords);
});

app.get("/api/albums/:slug", (req, res) => {
  const slug = req.params.slug;
  const selectedAlbum = vinylRecords.find((album) => album.slug === slug);
  if (!selectedAlbum) {
    return res.status(404).json({ message: "Album not found" });
  }
  res.json(selectedAlbum);
});

app.listen(PORT, () =>
  console.log(`Server is running on http://localhost:${PORT}`),
);
