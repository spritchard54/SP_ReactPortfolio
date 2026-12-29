import { MongoClient, BSON } from "mongodb";
import { readFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import process from "node:process";

const normalizeAlbum = (album) => {
  const { _id, ...albumData } = album;

  return albumData;
};

const getDifferingKeys = (jsonAlbum, dbAlbum) => {
  const normalizedJson = normalizeAlbum(jsonAlbum);
  const normalizedDb = normalizeAlbum(dbAlbum);

  const allKeys = new Set([
    ...Object.keys(normalizedJson),
    ...Object.keys(normalizedDb),
  ]);

  return [...allKeys].filter(
    (key) =>
      !Object.hasOwn(normalizedJson, key) ||
      !Object.hasOwn(normalizedDb, key) ||
      !isDeepStrictEqual(normalizedJson[key], normalizedDb[key]),
  );
};

const jsonFilePath = new URL(
  process.argv[2] || "../src/data/vinylRecords.json",
  import.meta.url,
);

console.log("Comparing JSON file:", jsonFilePath.pathname);

const jsonData = await readFile(jsonFilePath, "utf8");

const jsonAlbums = BSON.EJSON.parse(jsonData);

console.log("JSON album count:", jsonAlbums.length);

const MONGODB_URI = process.env.MONGODB_URI;
const MONGODB_DB_NAME = process.env.MONGODB_DB_NAME;

if (!MONGODB_URI || !MONGODB_DB_NAME) {
  throw new Error("MongoDB configuration is missing.");
}

const client = new MongoClient(MONGODB_URI);

try {
  await client.connect();

  const db = client.db(MONGODB_DB_NAME);
  const albumsCollection = db.collection("albums");
  const dbAlbums = await albumsCollection.find().toArray();

  console.log("MongoDB database:", db.databaseName);
  console.log("MongoDB album count:", dbAlbums.length);

  const jsonSlugs = jsonAlbums.map((album) => album.slug);
  const dbSlugs = dbAlbums.map((album) => album.slug);

  console.log("JSON slugs:", jsonSlugs.length);
  console.log("MongoDB slugs:", dbSlugs.length);

  const uniqueJsonSlugs = new Set(jsonSlugs);
  const uniqueDbSlugs = new Set(dbSlugs);

  console.log("Unique JSON slugs:", uniqueJsonSlugs.size);
  console.log("Unique MongoDB slugs:", uniqueDbSlugs.size);

  const missingFromDb = jsonSlugs.filter((slug) => !uniqueDbSlugs.has(slug));
  const missingFromJson = dbSlugs.filter((slug) => !uniqueJsonSlugs.has(slug));

  console.log("Missing from MongoDB:", missingFromDb);
  console.log("Missing from JSON:", missingFromJson);

  const invalidJsonSlugs = jsonSlugs.filter(
    (slug) => typeof slug !== "string" || slug.trim() === "",
  );
  const invalidDbSlugs = dbSlugs.filter(
    (slug) => typeof slug !== "string" || slug.trim() === "",
  );

  console.log("Invalid JSON slugs:", invalidJsonSlugs);
  console.log("Invalid MongoDB slugs:", invalidDbSlugs);

  const hasInvalidAlbumIdentifiers =
    invalidJsonSlugs.length > 0 ||
    invalidDbSlugs.length > 0 ||
    uniqueJsonSlugs.size !== jsonSlugs.length ||
    uniqueDbSlugs.size !== dbSlugs.length ||
    missingFromDb.length > 0 ||
    missingFromJson.length > 0;

  if (hasInvalidAlbumIdentifiers) {
    throw new Error(
      "Album identifier validation failed. Resolve discrepancies before comparing album properties.",
    );
  }

  //   console.log("Sample JSON slug:", jsonAlbums[0].slug);
  //   console.log("Sample JSON ID:", jsonAlbums[0]._id);

  //   console.log("Sample MongoDB slug:", dbAlbums[0].slug);
  //   console.log("Sample MongoDB ID:", dbAlbums[0]._id);

  //   const normalizedJsonAlbum = normalizeAlbum(jsonAlbums[0]);
  //   const normalizedDbAlbum = normalizeAlbum(dbAlbums[0]);

  //   console.log("Original JSON ID:", jsonAlbums[0]._id);

  //   console.log("Normalized JSON ID:", normalizedJsonAlbum._id);

  //   console.log(
  //     "Sample albums match:",
  //     isDeepStrictEqual(normalizedJsonAlbum, normalizedDbAlbum),
  //   );

  const mismatchedAlbums = jsonAlbums.filter((jsonAlbum) => {
    const dbAlbum = dbAlbums.find((album) => album.slug === jsonAlbum.slug);

    return !isDeepStrictEqual(
      normalizeAlbum(jsonAlbum),
      normalizeAlbum(dbAlbum),
    );
  });

  console.log("Mismatched album count:", mismatchedAlbums.length);

  mismatchedAlbums.forEach((jsonAlbum) => {
    const dbAlbum = dbAlbums.find((album) => album.slug === jsonAlbum.slug);

    const differingKeys = getDifferingKeys(jsonAlbum, dbAlbum);

    console.log("\n", jsonAlbum.artist, "-", jsonAlbum.albumName);

    differingKeys.forEach((key) => {
      console.log("Property:", key);
      console.log("JSON value:", jsonAlbum[key]);
      console.log("MongoDB value:", dbAlbum[key]);
      console.log("--------------------");
    });
  });
} finally {
  await client.close();
}
