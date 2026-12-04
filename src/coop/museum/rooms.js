const PREVIOUS_ROOM_LIST_KEY = "museum-rooms-v1";
const LEGACY_ROOM = { id: "grand-hall", name: "Grand Hall", createdAt: 0, ownerId: "museum" };
function isRoomInfo(value) {
  if (!value || typeof value !== "object") return false;
  const room = value;
  return typeof room.id === "string" && room.id.length > 0 && room.id.length <= 80 && typeof room.name === "string" && room.name.trim().length > 0 && room.name.length <= 60 && typeof room.createdAt === "number" && Number.isFinite(room.createdAt) && typeof room.ownerId === "string" && room.ownerId.length <= 128;
}
function roomDirectoryOf(doc) {
  return doc.getMap("roomDirectory");
}
function migrateSavedRooms(doc) {
  const saved = localStorage.getItem(PREVIOUS_ROOM_LIST_KEY);
  if (!saved) return;
  let parsed;
  try {
    parsed = JSON.parse(saved);
  } catch (error) {
    console.warn("Could not migrate saved rooms:", error);
    return;
  }
  if (!Array.isArray(parsed)) return;
  const directory = roomDirectoryOf(doc);
  doc.transact(() => {
    for (const room of parsed.slice(0, 200)) {
      if (isRoomInfo(room) && !directory.has(room.id)) directory.set(room.id, room);
    }
  });
}
function createRoom(doc, name, ownerId) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 60) throw new Error("Room names must be between 1 and 60 characters.");
  const room = { id: crypto.randomUUID(), name: trimmed, createdAt: Date.now(), ownerId };
  roomDirectoryOf(doc).set(room.id, room);
  return room;
}
export {
  LEGACY_ROOM,
  createRoom,
  isRoomInfo,
  migrateSavedRooms,
  roomDirectoryOf
};
