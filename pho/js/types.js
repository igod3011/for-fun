/* Shared vocabulary. Loaded first. Works in the browser (window.Pho) and in Node (require). */
(function (root) {
  const Pho = root.Pho = root.Pho || {};
  // wall: facade paint, trim: shutters/railings, glow: light colour of the windows at night, sign: signboard colour, ink: sign lettering
  Pho.TYPES = {
    lam:      { ten: 'Việc',        wall: '#d9c08a', trim: '#2f5d50', glow: '#cfe4ff', sign: '#1d4e89', ink: '#ffffff' },
    an:       { ten: 'Ăn',          wall: '#e2a45c', trim: '#7a2e1d', glow: '#ffc46b', sign: '#c8281e', ink: '#ffe45c' },
    caphe:    { ten: 'Cà phê',      wall: '#b98a5e', trim: '#3a2a1e', glow: '#ffb65c', sign: '#3b2417', ink: '#f6dfb4' },
    tap:      { ten: 'Thể thao',    wall: '#8fb9a8', trim: '#17403a', glow: '#d9ff9c', sign: '#0f7a5a', ink: '#ffffff' },
    hoc:      { ten: 'Học',         wall: '#e8d9a8', trim: '#345a7d', glow: '#fff0b8', sign: '#23527c', ink: '#fff3c4' },
    ban:      { ten: 'Bạn bè',      wall: '#e59a7f', trim: '#35586b', glow: '#ff9d5c', sign: '#e8662a', ink: '#ffffff' },
    yeu:      { ten: 'Hẹn hò',      wall: '#eab0ae', trim: '#7d2f45', glow: '#ff8f9e', sign: '#c22f58', ink: '#ffffff' },
    giadinh:  { ten: 'Gia đình',    wall: '#ecc977', trim: '#4a6b3a', glow: '#ffd078', sign: '#a63a24', ink: '#ffe9ad' },
    di:       { ten: 'Đi lại',      wall: '#8db4c9', trim: '#274b63', glow: '#a8e4ff', sign: '#0c6fae', ink: '#ffffff' },
    mua:      { ten: 'Mua sắm',     wall: '#d8a0b8', trim: '#4f2f59', glow: '#ff9be8', sign: '#d11f7a', ink: '#ffffff' },
    khoe:     { ten: 'Sức khoẻ',    wall: '#d7e3d3', trim: '#2c6e4f', glow: '#baffd4', sign: '#0b8f4d', ink: '#ffffff' },
    nghi:     { ten: 'Nghỉ',        wall: '#a9a6c9', trim: '#3d3a63', glow: '#8f9cff', sign: '#4b4790', ink: '#f2eeff' },
    choi:     { ten: 'Giải trí',    wall: '#9c86b8', trim: '#38234f', glow: '#d07bff', sign: '#6d22b8', ink: '#fff06a' },
    tao:      { ten: 'Làm ra',      wall: '#7fa8a4', trim: '#1f3f45', glow: '#6cf3e0', sign: '#0d3b45', ink: '#7dffe9' },
    viecnha:  { ten: 'Việc nhà',    wall: '#cdb69a', trim: '#54432f', glow: '#ffe0a8', sign: '#5a6b2f', ink: '#ffffff' },
    khac:     { ten: 'Chuyện khác', wall: '#c9b98f', trim: '#4a5a52', glow: '#ffdca0', sign: '#495a63', ink: '#ffffff' },
  };
  Pho.PROPS = ['meo','cho','xemay','hoa','cay','den_long','dieu_hoa','quan_ao','bong_bay','sach','may_tinh','bia','banh_sinh_nhat','vot','mua','qua','loa','xe_dap','long_chim','may_anh'];
  Pho.DIM = { LOT: 4.4, GROUND: 3.7, FLOOR: 3.15, DEPTH: 9, WALK_Z: 3, WALK_Y: 0.16, ROAD_Z: 11, MAX_FLOORS: 8 };
  // small deterministic random generator, string or number seed
  Pho.rng = function (seed) {
    let h = 1779033703; const s = String(seed);
    for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; }
    return function () { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  };
  if (typeof module !== 'undefined') module.exports = Pho;
})(typeof window !== 'undefined' ? window : globalThis);
