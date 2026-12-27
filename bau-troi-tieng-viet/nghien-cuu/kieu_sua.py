"""Editorial decisions on the Kiều text. CHON: variant readings. SUA: misprints, corrected with a reason."""
CHON = {18: "Mỗi người một vẻ, mười phân vẹn mười.",          # duyet: Một người một vẻ
        77: "Sắm sanh nếp tử, xe châu,",                       # both: Sắm xanh; duyet: xe trâu
        120: "Thoắt đâu trận gió cuốn cờ đến ngay.",           # hunspell: Phút đâu
        173: "Gương nga chênh chếch dòm song,",                # hunspell: Mảnh trăng
        285: "Tấc gang đồng tỏa nguyên phong,",                # duyet: động khóa nguồn phong
        286: "Tuyệt mù nào thấy bóng hồng vào ra."}            # duyet: Tịt mù
_dot = "the full stop was read as a dot below"
SUA = {320: [("chẳng như", "chẳng nhe", "must rhyme with rè (321)")],
       318: [("Khuyến vàng", "Xuyến vàng", "xuyến = bracelet")],
       506: [("đầụ", "đầu", _dot)], 1054: [("ngồị", "ngồi", _dot)], 1174: [("aỉ", "ai?", "question mark read as a hook")],
       1362: [("saỏ", "sao?", "question mark read as a hook")], 1488: [("nàọ", "nào", _dot)],
       2920: [("ngườị", "người", _dot)], 2946: [("dờỉ", "dời?", "question mark read as a hook")], 3042: [("vừạ", "vừa", _dot)],
       676: [("nưóc", "nước", "mark on the wrong letter")], 754: [("chẩy", "chảy", "modern spelling")],
       759: [("giất", "giấc", "misprint")], 831: [("dến", "đến", "misprint")], 905: [("dến", "đến", "misprint")],
       1350: [("trươc", "trước", "missing mark")], 1396: [("Đẫu", "Dẫu", "misprint")],
       1752: [("Liểu bồ", "Liệu bài", "nonsense reading")], 2292: [("nời", "nơi", "misprint")],
       2351: [("dốn ngôi", "rốn ngồi", "misprint")], 821 + 1: [("rẻ giá", "rẽ giá", "misprint")],
       1009: [("chưn", "chân", "same word, standard spelling")], 1525: [("-dôi", "đôi", "misprint")],
       773: [("Lậy", "Lạy", "modern spelling")]}
