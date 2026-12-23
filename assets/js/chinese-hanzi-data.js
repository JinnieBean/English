/* Characters for chinese_hanzi.html.
 * [character, syllable + tone, meaning, Sino-Vietnamese reading, memory hint] */
const group = (id, title, note, rows) => ({
    id, title, note,
    chars: rows.map(([hanzi, sound, meaning, hanviet, hint]) => ({
        hanzi, meaning, hanviet, hint,
        syllable: sound.slice(0, -1),
        tone: Number(sound.slice(-1))
    }))
});

export const HANZI_GROUPS = [
    group('numbers', 'Numbers', 'Số từ 1 đến 10', [
        ['一', 'yi1', 'một', 'nhất', 'Một nét ngang là một.'],
        ['二', 'er4', 'hai', 'nhị', 'Hai nét ngang, nét dưới dài hơn.'],
        ['三', 'san1', 'ba', 'tam', 'Ba nét ngang, nét cuối dài nhất.'],
        ['四', 'si4', 'bốn', 'tứ', 'Một khung bốn cạnh, bên trong có hai nét như hai chân.'],
        ['五', 'wu3', 'năm', 'ngũ', 'Nét ngang trên và dưới kẹp phần giữa.'],
        ['六', 'liu4', 'sáu', 'lục', 'Như người dang tay, đứng xoạc hai chân.'],
        ['七', 'qi1', 'bảy', 'thất', 'Giống số 7 lộn ngược có gạch ngang.'],
        ['八', 'ba1', 'tám', 'bát', 'Hai nét tách ra hai bên, không chạm nhau.'],
        ['九', 'jiu3', 'chín', 'cửu', 'Nét phẩy, rồi nét gập có móc ở cuối.'],
        ['十', 'shi2', 'mười', 'thập', 'Giống dấu cộng.']
    ]),
    group('nature', 'Nature', 'Thiên nhiên', [
        ['日', 'ri4', 'mặt trời; ngày', 'nhật', 'Mặt trời vẽ vuông, vạch giữa là đốm sáng.'],
        ['月', 'yue4', 'mặt trăng; tháng', 'nguyệt', 'Trăng khuyết đứng nghiêng, hai vạch bên trong.'],
        ['山', 'shan1', 'núi', 'sơn', 'Ba đỉnh núi, đỉnh giữa cao nhất.'],
        ['水', 'shui3', 'nước', 'thủy', 'Dòng chảy ở giữa, nước bắn ra hai bên.'],
        ['火', 'huo3', 'lửa', 'hỏa', 'Ngọn lửa với hai tia lửa bắn ra.'],
        ['木', 'mu4', 'cây, gỗ', 'mộc', 'Thân cây, cành ngang và hai rễ xoè xuống.'],
        ['土', 'tu3', 'đất', 'thổ', 'Mầm cây nhô lên khỏi mặt đất. Nét dưới dài hơn.'],
        ['田', 'tian2', 'ruộng', 'điền', 'Thửa ruộng chia bốn ô.'],
        ['石', 'shi2', 'đá', 'thạch', 'Hòn đá nằm dưới vách núi.'],
        ['雨', 'yu3', 'mưa', 'vũ', 'Mây ở trên, bốn giọt mưa rơi bên trong.']
    ]),
    group('people', 'People', 'Con người', [
        ['人', 'ren2', 'người', 'nhân', 'Một người đang bước, hai chân dang ra.'],
        ['口', 'kou3', 'miệng', 'khẩu', 'Cái miệng mở vuông.'],
        ['手', 'shou3', 'tay', 'thủ', 'Bàn tay với các ngón và cổ tay.'],
        ['目', 'mu4', 'mắt', 'mục', 'Con mắt dựng đứng, hai vạch là tròng mắt.'],
        ['耳', 'er3', 'tai', 'nhĩ', 'Hình vành tai với các nếp bên trong.'],
        ['心', 'xin1', 'tim', 'tâm', 'Nét cong ôm lấy, ba chấm như nhịp tim.'],
        ['女', 'nv3', 'phụ nữ', 'nữ', 'Một người ngồi, tay vòng trước ngực.'],
        ['子', 'zi3', 'con', 'tử', 'Đứa bé đầu to, hai tay dang ra.'],
        ['大', 'da4', 'to, lớn', 'đại', 'Người dang rộng hai tay để tả vật lớn.'],
        ['小', 'xiao3', 'nhỏ', 'tiểu', 'Vật ở giữa bị chia nhỏ ra hai bên.']
    ]),
    group('combined', 'Combined', 'Ghép từ các chữ đã học', [
        ['明', 'ming2', 'sáng', 'minh', '日 mặt trời + 月 mặt trăng = sáng.'],
        ['林', 'lin2', 'rừng', 'lâm', 'Hai cây 木 là rừng.'],
        ['森', 'sen1', 'rừng rậm', 'sâm', 'Ba cây 木 là rừng rậm.'],
        ['休', 'xiu1', 'nghỉ', 'hưu', 'Người 人 tựa vào gốc cây 木 để nghỉ.'],
        ['好', 'hao3', 'tốt', 'hảo', 'Mẹ 女 ở bên con 子 là điều tốt.'],
        ['看', 'kan4', 'nhìn', 'khán', 'Tay 手 che trên mắt 目 để nhìn xa.'],
        ['男', 'nan2', 'nam giới', 'nam', 'Người dùng sức 力 trên ruộng 田.'],
        ['尖', 'jian1', 'nhọn', 'tiêm', 'Trên nhỏ 小, dưới to 大 là nhọn.'],
        ['从', 'cong2', 'từ; đi theo', 'tòng', 'Hai người 人 đi nối nhau.'],
        ['众', 'zhong4', 'đông người', 'chúng', 'Ba người 人 là đám đông.']
    ])
];
