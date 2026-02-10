/**
 * Atlas loader for room tiles. Loads room.png (16x16 tiles).
 * TILE_SRC = 16; atlas grid assumed 8 columns.
 */
(function (global) {
  const TILE_SRC = 16;
  const ATLAS_COLS = 8;
  let image = null;

  function load(path) {
    path = path || 'room.png';
    return new Promise(function (resolve, reject) {
      const img = new Image();
      img.onload = function () {
        image = img;
        resolve(img);
      };
      img.onerror = function () {
        reject(new Error('Atlas load failed: ' + path));
      };
      img.src = path;
    });
  }

  function isLoaded() {
    return image != null && image.complete && image.naturalWidth > 0;
  }

  function getImage() {
    return image;
  }

  global.RoomAtlas = {
    TILE_SRC,
    ATLAS_COLS,
    load,
    isLoaded,
    getImage,
  };
})(typeof window !== 'undefined' ? window : this);
