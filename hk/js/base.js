/* Shared vocabulary. Browser (window.Hk) and Node. */
(function (root) {
  const Hk = root.Hk = root.Hk || {};
  // id: [lat, lng, short label]. Everything on the toy map hangs on these; data.js adds the texts and prices.
  Hk.GEO = {
    hkg: [22.3080, 113.9185, 'Sân bay'], disney: [22.3130, 114.0413, 'Disneyland'], phat: [22.2540, 113.9050, 'Phật Lớn'], taio: [22.2530, 113.8620, 'Làng chài Tai O'], tungchung: [22.2893, 113.9415, 'Tung Chung'],
    bentst: [22.2938, 114.1686, 'Bến phà Tsim Sha Tsui'], saotst: [22.2930, 114.1747, 'Đại lộ Ngôi sao'], tst: [22.2975, 114.1722, 'Tsim Sha Tsui'], jordan: [22.3049, 114.1716, 'Jordan'], temple: [22.3065, 114.1700, 'Chợ đêm Temple'],
    mongkok: [22.3193, 114.1694, 'Mong Kok'], ssp: [22.3307, 114.1622, 'Sham Shui Po'], wts: [22.3425, 114.1937, 'Wong Tai Sin'], chilin: [22.3407, 114.2050, 'Chi Lin'], choihung: [22.3350, 114.2070, 'Choi Hung'], lionrock: [22.3520, 114.1870, 'Núi Sư Tử'],
    westk: [22.3010, 114.1590, 'West Kowloon'], kaitak: [22.3060, 114.2130, 'Kai Tak'],
    bencentral: [22.2870, 114.1610, 'Bến phà Central'], central: [22.2820, 114.1580, 'Central'], soho: [22.2830, 114.1520, 'Soho'], peak: [22.2710, 114.1500, 'Đỉnh Peak'], gatram: [22.2776, 114.1590, 'Ga tàu leo núi'], sheungwan: [22.2866, 114.1500, 'Sheung Wan'],
    causeway: [22.2800, 114.1840, 'Causeway Bay'], monster: [22.2845, 114.2118, 'Quái vật nhà'], oceanpark: [22.2467, 114.1757, 'Ocean Park'], stanley: [22.2190, 114.2130, 'Stanley'], dragon: [22.2370, 114.2430, 'Lưng Rồng'], sheko: [22.2300, 114.2520, 'Shek O'],
    lamma: [22.2260, 114.1120, 'Đảo Lamma'], cheungchau: [22.2085, 114.0290, 'Cheung Chau'], hanoi: [21.2187, 105.8042, 'Hà Nội'], macau: [22.1970, 113.5590, 'Ma Cao']
  };
  Hk.VEHICLES = {   // id: label
    maybay: 'Máy bay', mtr: 'MTR', tauheo: 'Tàu Disney', aex: 'Airport Express', bus: 'Xe buýt hai tầng', dingding: 'Xe điện ding ding', pha: 'Phà Star Ferry', phadao: 'Phà ra đảo', leonui: 'Tàu leo núi', captreo: 'Cáp treo', taxi: 'Taxi đỏ', dibo: 'Đi bộ', thangcuon: 'Thang cuốn'
  };
  Hk.rng = function (seed) { let h = 1779033703; const s = String(seed); for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; };
  if (typeof module !== 'undefined') module.exports = Hk;
})(typeof window !== 'undefined' ? window : globalThis);
