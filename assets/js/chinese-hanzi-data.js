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
    group('numbers', 'Số đếm', 'Từ 1 đến 10', [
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
    group('nature', 'Thiên nhiên', 'Mặt trời, núi, nước, cây', [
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
    group('people', 'Con người', 'Người và các bộ phận', [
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
    group('combined', 'Chữ ghép', 'Ghép từ các chữ đã học', [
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
    ]),
    group('hsk1', 'Chữ trong 15 bài', 'Các chữ còn lại của sách HSK 1', [
        ['见', 'jian4', 'gặp, thấy', 'kiến', 'Trên là khung mắt, dưới là chân bước tới.'],
        ['不', 'bu4', 'không', 'bất', 'Nét ngang chắn ở trên, bên dưới không lên được.'],
        ['中', 'zhong1', 'giữa', 'trung', 'Nét sổ đi xuyên chính giữa khung.'],
        ['儿', 'er2', 'con; vần cuốn lưỡi', 'nhi', 'Hai chân của đứa bé đang tập đi.'],
        ['几', 'ji3', 'mấy', 'kỷ', 'Giống chiếc bàn nhỏ có hai chân.'],
        ['了', 'le5', 'rồi', 'liễu', 'Giống 子 nhưng chưa có hai tay.'],
        ['我', 'wo3', 'tôi', 'ngã', 'Tay 手 cầm cây giáo 戈 để giữ phần mình.'],
        ['东', 'dong1', 'phía đông', 'đông', 'Nét gập ở trên, bên dưới giống chữ 小.'],
        ['西', 'xi1', 'phía tây', 'tây', 'Chim về tổ khi mặt trời lặn ở hướng tây.'],
        ['书', 'shu1', 'sách', 'thư', 'Hai nét gập như trang sách, nét sổ như gáy sách.'],
        ['少', 'shao3', 'ít', 'thiểu', 'Chữ 小 nhỏ thêm một nét phẩy là ít.'],
        ['个', 'ge4', 'cái, người (lượng từ)', 'cá', 'Một mái che trên một cây que đứng.'],
        ['在', 'zai4', 'ở, tại', 'tại', 'Có đất 土 ở dưới, là có chỗ để ở.'],
        ['工', 'gong1', 'công việc', 'công', 'Giống cây thước của người thợ.'],
        ['上', 'shang4', 'trên', 'thượng', 'Phần nhô lên nằm trên vạch ngang.'],
        ['下', 'xia4', 'dưới', 'hạ', 'Phần còn lại nằm dưới vạch ngang.'],
        ['本', 'ben3', 'gốc; quyển', 'bản', 'Cây 木 thêm một vạch ở gốc.'],
        ['末', 'mo4', 'cuối', 'mạt', 'Cây 木 thêm một vạch dài ở ngọn.'],
        ['午', 'wu3', 'giữa trưa', 'ngọ', 'Khác 牛 con bò: nét sổ không nhô lên đầu.'],
        ['电', 'dian4', 'điện', 'điện', 'Tia chớp đi xuyên đám mây, đuôi cong lên.'],
        ['天', 'tian1', 'trời; ngày', 'thiên', 'Khoảng trời ở trên đầu người to 大.'],
        ['气', 'qi4', 'khí, hơi', 'khí', 'Ba làn hơi bay lên.'],
        ['习', 'xi2', 'luyện tập', 'tập', 'Một bên cánh chim đang tập bay.'],
        ['开', 'kai1', 'mở; lái', 'khai', 'Hai cánh cửa đang mở ra.'],
        ['车', 'che1', 'xe', 'xa', 'Nét sổ là trục xe đi xuyên qua thùng xe.'],
        ['回', 'hui2', 'về', 'hồi', 'Vòng nhỏ nằm trong vòng lớn, đi rồi quay về.'],
        ['年', 'nian2', 'năm', 'niên', 'Nét sổ dài viết sau cùng, đi xuống tận dưới.'],
        ['出', 'chu1', 'ra', 'xuất', 'Giống hai chữ 山 chồng lên nhau, mầm cây nhô ra.'],
        ['飞', 'fei1', 'bay', 'phi', 'Cánh chim dang ra với hai nét lông.']
    ])
];
