const API_BASE_URL = "http://localhost:3001";

export const getAllAlbums = async () => {
  const response = await fetch(`${API_BASE_URL}/api/albums`);
  if (!response.ok) {
    throw new Error("Could not retrieve albums");
  }
  const data = await response.json();
  return data;
};
