/* A made-up year, used only by "Xem phố mẫu một năm". Never saved. */
(function () {
  const Pho = window.Pho;
  // [type, mood, sign, text, props, key, keyLabel, amount]
  const R = [
    ['lam',0,'VĂN PHÒNG HỌP','Họp cả sáng',['may_tinh']],['lam',-1,'DEADLINE 24/7','Chạy deadline tới khuya',['may_tinh']],['lam',1,'CHỐT ĐƠN','Chốt xong một việc lớn',['hoa']],
    ['an',1,'BÚN CHẢ','Trưa ăn bún chả',[],'bun-cha','Bún chả',50000],['an',1,'PHỞ BÒ TÁI LĂN','Sáng ăn phở',[],'pho','Phở',55000],['an',0,'CƠM RANG DƯA BÒ','Cơm rang một mình',[],null,null,45000],['an',1,'BÚN ĐẬU','Bún đậu mắm tôm cả hội',['bia'],null,null,90000],
    ['caphe',1,'CÀ PHÊ TRỨNG','Cà phê trứng trên phố',[],'ca-phe','Cà phê',45000],['caphe',0,'NÂU ĐÁ','Nâu đá ngồi vỉa hè',['xemay'],'ca-phe','Cà phê',30000],
    ['tap',1,'PHÒNG TẬP','Tập ngực vai',[],'gym','Tập gym'],['tap',2,'SÂN PICKLEBALL','Đánh pickleball thắng',['vot'],'pickleball','Pickleball'],['tap',0,'CHẠY BỘ HỒ TÂY','Chạy bộ một vòng',[],'chay-bo','Chạy bộ'],
    ['hoc',0,'LỚP TIẾNG ANH','Học tiếng Anh 30 phút',['sach'],'tieng-anh','Tiếng Anh'],['hoc',1,'HIỆU SÁCH CŨ','Đọc xong một cuốn',['sach']],
    ['ban',2,'BIA HƠI','Bia hơi với hội bạn cũ',['bia','den_long'],null,null,250000],['ban',1,'TRÀ ĐÁ TÁN DÓC','Ngồi trà đá nói chuyện',[],null,null,10000],
    ['yeu',2,'HẸN TỐI NAY','Đi dạo buổi tối hai người',['hoa']],['yeu',-2,'','Cãi nhau, về sớm',['mua']],
    ['giadinh',1,'CƠM NHÀ','Về ăn cơm với bố mẹ',['cay'],'ve-nha','Về nhà'],['giadinh',1,'GỌI MẸ','Gọi điện cho mẹ',[],'goi-me','Gọi mẹ'],
    ['di',2,'BẾN XE HÀ GIANG','Lên Hà Giang ngắm núi',['may_anh']],['di',0,'TẮC ĐƯỜNG','Kẹt xe một tiếng',['xemay']],
    ['mua',1,'QUẦN ÁO','Mua áo khoác mới',['qua'],null,null,650000],['khoe',-1,'NHÀ THUỐC','Ốm, nằm cả ngày',['mua']],['khoe',0,'NHA KHOA','Đi khám răng',[],'kham-rang','Khám răng'],
    ['nghi',0,'NHÀ NGHỈ 24/7','Ngủ cả ngày',['meo']],['nghi',1,'NGỦ TRƯA','Ngủ trưa một giấc dài',['meo']],['choi',1,'RẠP PHIM','Xem phim tối',[],null,null,120000],['choi',1,'TIỆM NET','Chơi game với em',[]],
    ['tao',2,'XƯỞNG ĐÊM','Làm xong bản đầu',['may_tinh']],['tao',0,'CODE THÂU ĐÊM','Thức sửa lỗi',['may_tinh']],
    ['viecnha',0,'GIẶT LÀ','Giặt một đống đồ',['quan_ao']],['viecnha',0,'SỬA XE MÁY','Thay dầu xe',['xemay'],'thay-dau','Thay dầu xe',150000],['viecnha',1,'HỚT TÓC NAM NỮ','Cắt tóc',[],'cat-toc','Cắt tóc',100000],
    ['khac',0,'CHUYỆN PHỐ','Ngồi nhìn mưa',['mua']],['giadinh',2,'SINH NHẬT','Sinh nhật cả nhà',['banh_sinh_nhat','bong_bay']]
  ];
  const pad = n => String(n).padStart(2, '0');
  Pho.demo = function (now) {
    const out = [], r = Pho.rng('pho-mau'), base = new Date(now); base.setHours(12, 0, 0, 0);
    let low = 0;
    for (let d = 330; d >= 0; d--) {
      const t = new Date(base); t.setDate(t.getDate() - d);
      const day = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
      if (r() < .03) low = 4;                       // a few hard days in a row
      if (r() < .1) continue;                       // quiet days
      const n = 1 + Math.floor(Math.pow(r(), 1.7) * 6);
      for (let k = 0; k < n; k++) {
        let x; do x = R[Math.floor(r() * R.length)]; while (low > 0 ? x[1] > 0 : x[1] < -1 && r() < .8);
        const at = new Date(t); at.setHours(7 + Math.round(15 * (k + r() * .8) / n), Math.floor(r() * 60));
        out.push({ id: 'mau' + d + '-' + k, day, at: +at, type: x[0], mood: low > 0 ? Math.min(-1, x[1]) : x[1], sign: x[2], text: x[3], props: x[4] || [], key: x[5] || null, keyLabel: x[6] || null, who: [], amount: x[7] || null });
      }
      if (low) low--;
    }
    return out;
  };
})();
