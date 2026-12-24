const base = require('../src/giaodien.js').ui;
module.exports = { ui: { ...base, slot: 'mau.v1', turn: 0, mapNote: '', mapEnd: '', mapNames: [], title: 'Hộp bánh trống', about: 'Vụ mẫu để thử máy.', kick: 'Vụ mẫu', blurb: 'Một hộp bánh trống và ba người khách.', map: undefined, mapAlt: 'Sơ đồ mẫu',
  helper: { ...base.helper, n: 'Chú Tư', tab: 'Chú Tư', role: 'Người giữ cửa', bio: 'Biết hết mọi chuyện.', p: 'p-tu', count: 'nhờ chú Tư', third: 'Nói thẳng nhé.' } } };
