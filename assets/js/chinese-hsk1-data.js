/* The 15 HSK 1 lessons (chinese_lesson.html, chinese_vocab.html, chinese_grammar.html).
 *
 * Word lists, grammar order and characters follow "Giáo trình chuẩn HSK 1". The
 * dialogues, examples and explanations are our own: do not paste the book's.
 *
 * word      hanzi|pinyin|type|Vietnamese|clips   ("+" first = not in the book's list)
 * sentence  hanzi|pinyin|Vietnamese|clips        words split by spaces, and the
 *           pinyin has exactly one group per word ("_" is a space inside one), so they line up
 * clips are only needed where a word has no recording, or should be read differently;
 * a leading "~" means the joined syllables are only a stand-in for the device's voice. */

const lines = (raw) => raw.trim().split('\n').map(s => s.trim());
const word = (line) => {
    const [hanzi, pinyin, type, meaning, clips] = line.replace(/^\+/, '').split('|');
    return { hanzi, pinyin, type, meaning, clips, extra: line.startsWith('+') };
};
export const sentence = (line) => {
    const [hanzi, pinyin, meaning, clips] = line.split('|');
    return {
        words: hanzi.replace(/([，。？！])(?=\p{Script=Han})/gu, '$1 ').split(' '), // each word keeps its punctuation
        pinyin: pinyin.split(' ').map(p => p.replace('_', ' ')),
        hanzi: hanzi.replaceAll(' ', ''),
        meaning, clips
    };
};
/** First line is the scene; the others are "A: sentence". */
const dialogue = (raw) => {
    const [scene, ...rest] = lines(raw);
    return { scene, lines: rest.map(l => ({ who: l[0], ...sentence(l.slice(2).trim()) })) };
};
/** "order" lines may end with other correct orders after " // ". */
const order = (raw) => lines(raw).map(l => {
    const [main, ...others] = l.split(' // ');
    return { ...sentence(main), others };
});
const lesson = ({ words, dialogues, grammar, order: o = '', ...rest }) => ({
    ...rest,
    words: lines(words).map(word),
    dialogues: dialogues.map(dialogue),
    grammar: grammar.map(g => ({ ...g, examples: lines(g.examples).map(sentence) })),
    order: o ? order(o) : []
});

export const WORD_TYPES = {
    dt: 'danh từ', đgt: 'động từ', tt: 'tính từ', đt: 'đại từ', pt: 'phó từ', lt: 'lượng từ',
    trt: 'trợ từ', nn: 'động từ năng nguyện', st: 'số từ', gt: 'giới từ', liên: 'liên từ', ct: 'thán từ', cụm: 'cụm từ', tr: 'tên riêng'
};

export const TOPICS = [
    { id: 'cau', title: 'Các kiểu câu' },
    { id: 'hoi', title: 'Đặt câu hỏi' },
    { id: 'tro', title: 'Trợ từ' },
    { id: 'kha', title: 'Muốn, biết, có thể' },
    { id: 'tu', title: 'Đại từ, lượng từ, phó từ' },
    { id: 'noi', title: 'Nơi chốn' },
    { id: 'gio', title: 'Thời gian' },
    { id: 'so', title: 'Con số' }
];

export const PARTS = [
    { id: 'phan-1', title: 'Bài 1–5', note: 'Chào hỏi, giới thiệu, gia đình', from: 1, to: 5 },
    { id: 'phan-2', title: 'Bài 6–10', note: 'Khả năng, mua sắm, nơi chốn', from: 6, to: 10 },
    { id: 'phan-3', title: 'Bài 11–15', note: 'Giờ giấc, thời tiết, kể chuyện', from: 11, to: 15 }
];

export const LESSONS = [
lesson({
    id: 1, hanzi: '你好', pinyin: 'Nǐ hǎo', title: 'Xin chào', goal: 'Chào hỏi, xin lỗi và đáp lại lời xin lỗi.',
    words: `
        你|nǐ|đt|bạn, anh, chị
        好|hǎo|tt|tốt, khỏe
        您|nín|đt|ông, bà, ngài (kính trọng)
        你们|nǐmen|đt|các bạn, các anh chị
        对不起|duìbuqǐ|đgt|xin lỗi
        没关系|méi guānxi|cụm|không sao đâu`,
    dialogues: [`Gặp bạn mới
        A: 你 好！|nǐ hǎo|Chào bạn!
        B: 你 好！|nǐ hǎo|Chào bạn!`,
    `Cô giáo vào lớp
        A: 你们 好！|nǐmen hǎo|Chào các em!
        B: 您 好！|nín hǎo|Em chào cô ạ!`,
    `Lỡ va phải người khác
        A: 对不起！|duìbuqǐ|Xin lỗi!
        B: 没关系！|méi_guānxi|Không sao đâu!`],
    grammar: [
        { topic: 'tu', title: '你 và 您', formula: '你 / 您 + 好', text: '你 dùng với bạn bè, người ngang tuổi. 您 dùng với người lớn tuổi, thầy cô, khách hàng. Cả hai đều là “bạn”, chỉ khác mức kính trọng.',
            examples: `你 好！|nǐ hǎo|Chào bạn!
                您 好！|nín hǎo|Chào ông, chào bà!` },
        { topic: 'tu', title: 'Số nhiều với 们', formula: 'đại từ + 们', text: 'Thêm 们 vào sau đại từ chỉ người để nói số nhiều. 您 thì không thêm 们 trong văn nói.',
            examples: `你们 好！|nǐmen hǎo|Chào các bạn!` }
    ],
    sound: [{ title: 'Hai thanh 3 đi liền nhau', text: 'Khi hai âm tiết thanh 3 đứng cạnh nhau, âm trước đọc thành thanh 2. Chữ viết pinyin vẫn giữ thanh 3: viết nǐ hǎo, đọc ní hǎo.',
        items: ['nǐ hǎo|ni2 hao3|xin chào', 'kěyǐ|ke2 yi3|có thể', 'yǔsǎn|yu2 san3|cái ô', 'shuǐguǒ|shui2 guo3|trái cây'], link: 'chinese_tones.html' }],
    chars: '一二三十八六',
    writing: [{ title: 'Năm nét đầu tiên', text: 'Ngang 一, sổ 丨, phẩy 丿, chấm 丶 và mác ㇏. Sáu chữ của bài này chỉ dùng các nét đó.' }]
}),
lesson({
    id: 2, hanzi: '谢谢你', pinyin: 'Xièxie nǐ', title: 'Cảm ơn bạn', goal: 'Cảm ơn, đáp lời cảm ơn và chào tạm biệt.',
    words: `
        谢谢|xièxie|đgt|cảm ơn
        不|bù|pt|không
        不客气|bú kèqi|cụm|đừng khách sáo, không có gì|bu2 ke4 qi4
        再见|zàijiàn|đgt|tạm biệt, hẹn gặp lại`,
    dialogues: [`Được người lạ giúp
        A: 谢谢 您！|xièxie nín|Cảm ơn bác ạ!
        B: 不客气！|bú_kèqi|Không có gì!`,
    `Cảm ơn cả nhóm
        A: 谢谢 你们！|xièxie nǐmen|Cảm ơn các bạn!
        B: 不客气！|bú_kèqi|Đừng khách sáo!`,
    `Ra về
        A: 再见！|zàijiàn|Tạm biệt!
        B: 再见！|zàijiàn|Hẹn gặp lại!`],
    grammar: [
        { topic: 'cau', title: '谢谢 + người', formula: '谢谢 (+ người)', text: '谢谢 đứng một mình đã đủ nghĩa. Muốn nói rõ cảm ơn ai, đặt người đó ngay sau 谢谢, giống tiếng Việt.',
            examples: `谢谢！|xièxie|Cảm ơn!
                谢谢 您！|xièxie nín|Cảm ơn ông, cảm ơn bà!` }
    ],
    sound: [{ title: 'Thanh nhẹ', text: 'Âm tiết mang thanh nhẹ đọc ngắn và nhẹ, pinyin không ghi dấu. Âm thứ hai của 谢谢 là một ví dụ.',
        items: ['xièxie|谢谢|cảm ơn', 'māma|妈妈|mẹ', 'bàba|爸爸|bố'], link: 'chinese_tones.html' },
    { title: 'Dấu thanh đặt ở đâu?', text: 'Dấu đặt trên nguyên âm chính theo thứ tự ưu tiên a, o, e, i, u, ü. Riêng iu và ui thì đặt trên chữ đứng sau: liù, duì. Ba vần iou, uei, uen có phụ âm đầu thì viết gọn thành iu, ui, un.', items: [], link: 'chinese_pinyin.html' }],
    chars: '口见山小不',
    writing: [{ title: 'Nét có gập và móc', text: 'Ngang gập 𠃍 trong 口, sổ gập ㄴ trong 山, sổ móc 亅 trong 小.' }]
}),
lesson({
    id: 3, hanzi: '你叫什么名字？', pinyin: 'Nǐ jiào shénme míngzi?', title: 'Bạn tên là gì?', goal: 'Hỏi tên, nghề nghiệp và quốc tịch.',
    words: `
        叫|jiào|đgt|tên là, gọi là
        什么|shénme|đt|cái gì, gì
        名字|míngzi|dt|tên
        我|wǒ|đt|tôi, mình
        是|shì|đgt|là
        老师|lǎoshī|dt|giáo viên, thầy cô
        吗|ma|trt|… không? … à? (cuối câu hỏi)
        学生|xuésheng|dt|học sinh, sinh viên
        人|rén|dt|người
        中国|Zhōngguó|tr|Trung Quốc|zhong1 guo2
        美国|Měiguó|tr|nước Mỹ
        +越南|Yuènán|tr|Việt Nam|yue4 nan2`,
    dialogues: [`Ngày đầu đi học
        A: 你 好！你 叫 什么 名字？|nǐ hǎo nǐ jiào shénme míngzi|Chào bạn! Bạn tên là gì?
        B: 我 叫 兰兰。你 叫 什么 名字？|wǒ jiào Lánlan nǐ jiào shénme míngzi|Mình tên là Lan Lan. Bạn tên là gì?
        A: 我 叫 阿南。|wǒ jiào Ānán|Mình tên là A Nam.`,
    `Ở cổng trường
        A: 您 是 老师 吗？|nín shì lǎoshī ma|Cô là giáo viên ạ?
        B: 我 是 老师。你 是 学生 吗？|wǒ shì lǎoshī nǐ shì xuésheng ma|Cô là giáo viên. Em là học sinh à?
        A: 是，我 是 学生。|shì wǒ shì xuésheng|Vâng, em là học sinh.`,
    `Hỏi quốc tịch
        A: 你 是 中国 人 吗？|nǐ shì Zhōngguó rén ma|Bạn là người Trung Quốc à?
        B: 我 不 是 中国 人，我 是 越南 人。|wǒ bú shì Zhōngguó rén wǒ shì Yuènán rén|Mình không phải người Trung Quốc, mình là người Việt Nam.`],
    grammar: [
        { topic: 'hoi', title: 'Hỏi “gì” với 什么', formula: '… 什么 (+ danh từ)？', text: 'Từ để hỏi đứng đúng chỗ của câu trả lời, không phải chuyển lên đầu câu. 什么 đứng trước danh từ: 什么名字 là “tên gì”.',
            examples: `你 叫 什么？|nǐ jiào shénme|Bạn tên gì?
                你 叫 什么 名字？|nǐ jiào shénme míngzi|Bạn tên là gì?` },
        { topic: 'cau', title: 'Câu “A là B” với 是', formula: 'A + 是 / 不是 + B', text: '是 nối hai danh từ. Phủ định thêm 不 phía trước và đọc là bú shì.',
            examples: `我 是 学生。|wǒ shì xuésheng|Tôi là học sinh.
                我 不 是 老师。|wǒ bú shì lǎoshī|Tôi không phải giáo viên.` },
        { topic: 'hoi', title: 'Câu hỏi có/không với 吗', formula: 'câu kể + 吗？', text: 'Giữ nguyên câu kể rồi thêm 吗 ở cuối. Trả lời bằng cách nhắc lại động từ: 是 hoặc 不是.',
            examples: `你 是 美国 人 吗？|nǐ shì Měiguó rén ma|Bạn là người Mỹ à?
                您 是 老师 吗？|nín shì lǎoshī ma|Cô là giáo viên ạ?` }
    ],
    order: `你 叫 什么 名字|nǐ jiào shénme míngzi|Bạn tên là gì?
        我 不 是 老师|wǒ bú shì lǎoshī|Tôi không phải giáo viên.
        你 是 学生 吗|nǐ shì xuésheng ma|Bạn là học sinh à?
        我 是 越南 人|wǒ shì Yuènán rén|Tôi là người Việt Nam.`,
    sound: [{ title: '不 đổi thanh', text: 'Trước âm tiết thanh 4, 不 đọc là bú. Các trường hợp khác vẫn là bù.',
        items: ['bú shì|bu2 shi4|không phải', 'bú kèqi|bu2 ke4 qi4|đừng khách sáo', 'bù hǎo|bu4 hao3|không tốt'], link: 'chinese_tones.html' },
    { title: 'j q x và z c s', text: 'j q x: mặt lưỡi áp lên vòm miệng, môi dẹt. z c s: đầu lưỡi sát răng. Sau j q x, ü viết thành u nhưng vẫn đọc ü.',
        items: ['jī|ji1|gà', 'zī|zi1|vốn', 'xī|xi1|tây', 'sī|si1|tơ lụa'], link: 'chinese_sounds.html' }],
    chars: '月心中人',
    writing: [{ title: 'Ngang trước sổ sau, phẩy trước mác sau', text: 'Chữ 十 viết nét ngang rồi mới đến nét sổ. Chữ 人 viết nét phẩy bên trái rồi đến nét mác bên phải.' }]
}),
lesson({
    id: 4, hanzi: '她是我的汉语老师', pinyin: 'Tā shì wǒ de Hànyǔ lǎoshī', title: 'Cô ấy là cô giáo dạy tôi tiếng Trung', goal: 'Giới thiệu người khác, hỏi ai và người nước nào.',
    words: `
        她|tā|đt|cô ấy, chị ấy, bà ấy
        谁|shéi|đt|ai
        的|de|trt|của
        汉语|Hànyǔ|dt|tiếng Trung
        哪|nǎ|đt|nào
        国|guó|dt|nước, quốc gia
        呢|ne|trt|thì sao? còn …?
        他|tā|đt|anh ấy, ông ấy
        同学|tóngxué|dt|bạn học
        朋友|péngyou|dt|bạn, bạn bè`,
    dialogues: [`Xem ảnh
        A: 他 是 谁？|tā shì shéi|Anh ấy là ai?
        B: 他 是 我 的 朋友，他 叫 阿南。|tā shì wǒ de péngyou tā jiào Ānán|Anh ấy là bạn của mình, tên là A Nam.
        A: 他 是 你 的 同学 吗？|tā shì nǐ de tóngxué ma|Anh ấy là bạn học của bạn à?
        B: 不 是。|bú shì|Không phải.`,
    `Nói về thầy cô
        A: 你 的 汉语 老师 是 哪 国 人？|nǐ de Hànyǔ lǎoshī shì nǎ guó rén|Giáo viên tiếng Trung của bạn là người nước nào?
        B: 她 是 中国 人。你 的 老师 呢？|tā shì Zhōngguó rén nǐ de lǎoshī ne|Cô ấy là người Trung Quốc. Còn giáo viên của bạn?
        A: 我 的 老师 是 越南 人。|wǒ de lǎoshī shì Yuènán rén|Giáo viên của mình là người Việt Nam.`,
    `Tìm cô Vương
        A: 谁 是 王 老师？|shéi shì Wáng lǎoshī|Ai là cô Vương?
        B: 她 是 王 老师。|tā shì Wáng lǎoshī|Cô ấy là cô Vương.
        A: 谢谢 你！|xièxie nǐ|Cảm ơn bạn!`],
    grammar: [
        { topic: 'hoi', title: 'Hỏi “ai” với 谁, “nào” với 哪', formula: '谁 · 哪 + danh từ', text: '谁 hỏi người. 哪 đứng trước danh từ để hỏi “nào”. 哪国人 là “người nước nào”.',
            examples: `她 是 谁？|tā shì shéi|Cô ấy là ai?
                你 是 哪 国 人？|nǐ shì nǎ guó rén|Bạn là người nước nào?` },
        { topic: 'tro', title: 'Sở hữu với 的', formula: 'người sở hữu + 的 + vật / người', text: 'Thứ tự ngược với tiếng Việt: “sách của tôi” là 我的书. Với người thân hoặc nơi mình thuộc về, 的 thường được bỏ: 我妈妈, 我家.',
            examples: `我 的 老师|wǒ de lǎoshī|giáo viên của tôi
                她 是 我 的 朋友。|tā shì wǒ de péngyou|Cô ấy là bạn của tôi.` },
        { topic: 'hoi', title: 'Hỏi ngược lại với 呢', formula: '… , danh từ + 呢？', text: 'Khi chủ đề đã rõ, chỉ cần nêu người hoặc vật rồi thêm 呢, không phải nhắc lại cả câu.',
            examples: `我 是 学生，你 呢？|wǒ shì xuésheng nǐ ne|Tôi là học sinh, còn bạn?
                他 呢？|tā ne|Còn anh ấy thì sao?` }
    ],
    order: `你 是 哪 国 人|nǐ shì nǎ guó rén|Bạn là người nước nào?
        她 是 我 的 朋友|tā shì wǒ de péngyou|Cô ấy là bạn của tôi.
        他 不 是 我 的 同学|tā bú shì wǒ de tóngxué|Anh ấy không phải bạn học của tôi.
        她 是 我 的 汉语 老师|tā shì wǒ de Hànyǔ lǎoshī|Cô ấy là giáo viên tiếng Trung của tôi.`,
    sound: [{ title: '一 đổi thanh', text: 'Đứng một mình hoặc khi đếm, 一 đọc yī. Trước thanh 4 đọc yí. Trước thanh 1, 2, 3 đọc yì.',
        items: ['yī|yi1|một', 'yí kuài|yi2 kuai4|một đồng', 'yì tiān|yi4 tian1|một ngày', 'yì nián|yi4 nian2|một năm'], link: 'chinese_tones.html' },
    { title: 'y và w ở đầu âm tiết', text: 'Không có phụ âm đầu thì i viết thành y, u thành w, ü thành yu: yě, wǒ, yuè.', items: [], link: 'chinese_pinyin.html' }],
    chars: '七儿几九',
    writing: [{ title: 'Trên trước dưới sau, trái trước phải sau', text: 'Chữ 三 viết từ nét trên cùng xuống. Chữ 你 viết xong phần bên trái rồi mới sang phần bên phải.' }]
}),
lesson({
    id: 5, hanzi: '她女儿今年二十岁', pinyin: 'Tā nǚ’ér jīnnián èrshí suì', title: 'Con gái cô ấy năm nay 20 tuổi', goal: 'Đếm đến 100, nói về gia đình và tuổi.',
    words: `
        家|jiā|dt|nhà, gia đình
        有|yǒu|đgt|có
        口|kǒu|lt|người (đếm người trong nhà)
        女儿|nǚ’ér|dt|con gái
        几|jǐ|đt|mấy
        岁|suì|lt|tuổi
        了|le|trt|rồi
        今年|jīnnián|dt|năm nay
        多|duō|pt|bao nhiêu; nhiều
        大|dà|tt|to, lớn
        一|yī|st|một
        二|èr|st|hai
        三|sān|st|ba
        四|sì|st|bốn
        五|wǔ|st|năm
        六|liù|st|sáu
        七|qī|st|bảy
        八|bā|st|tám
        九|jiǔ|st|chín
        十|shí|st|mười`,
    dialogues: [`Nhà có mấy người
        A: 你 家 有 几 口 人？|nǐ jiā yǒu jǐ kǒu rén|Nhà bạn có mấy người?
        B: 我 家 有 四 口 人。你 家 呢？|wǒ jiā yǒu sì kǒu rén nǐ jiā ne|Nhà mình có bốn người. Còn nhà bạn?
        A: 我 家 有 五 口 人。|wǒ jiā yǒu wǔ kǒu rén|Nhà mình có năm người.`,
    `Con gái cô Vương
        A: 王 老师 有 女儿 吗？|Wáng lǎoshī yǒu nǚ’ér ma|Cô Vương có con gái không?
        B: 有。|yǒu|Có.
        A: 她 女儿 几 岁 了？|tā nǚ’ér jǐ suì le|Con gái cô ấy mấy tuổi rồi?
        B: 她 女儿 今年 六 岁 了。|tā nǚ’ér jīnnián liù suì le|Con gái cô ấy năm nay sáu tuổi rồi.`,
    `Hỏi tuổi bạn bè
        A: 你 今年 多 大 了？|nǐ jīnnián duō dà le|Năm nay bạn bao nhiêu tuổi rồi?
        B: 我 二十三 岁 了。你 呢？|wǒ èrshísān suì le nǐ ne|Mình 23 tuổi rồi. Còn bạn?
        A: 我 今年 十九 岁。|wǒ jīnnián shíjiǔ suì|Mình năm nay 19 tuổi.`],
    grammar: [
        { topic: 'hoi', title: 'Hỏi “mấy” với 几', formula: '几 + lượng từ + danh từ', text: '几 hỏi số lượng nhỏ, thường dưới 10. Giữa 几 và danh từ phải có lượng từ.',
            examples: `你 家 有 几 口 人？|nǐ jiā yǒu jǐ kǒu rén|Nhà bạn có mấy người?
                她 几 岁 了？|tā jǐ suì le|Cô bé mấy tuổi rồi?` },
        { topic: 'so', title: 'Số đến 100', formula: 'chục + 十 + đơn vị', text: 'Ghép y như tiếng Việt: 十一 là 11, 二十 là 20, 二十三 là 23. 100 là 一百 yìbǎi.',
            examples: `十二 岁|shí’èr suì|12 tuổi
                四十五 岁|sìshíwǔ suì|45 tuổi` },
        { topic: 'tro', title: '了 chỉ sự thay đổi', formula: 'câu + 了', text: '了 ở cuối câu cho biết tình hình đã khác trước, gần với “rồi” của tiếng Việt.',
            examples: `我 二十 岁 了。|wǒ èrshí suì le|Tôi 20 tuổi rồi.
                她 今年 五十 岁 了。|tā jīnnián wǔshí suì le|Bà ấy năm nay 50 tuổi rồi.` },
        { topic: 'hoi', title: 'Hỏi tuổi với 多大', formula: 'người + 多大 (了)？', text: 'Với trẻ nhỏ hỏi 几岁, với người lớn và bạn bè hỏi 多大. Câu trả lời về tuổi không cần 是.',
            examples: `你 多 大 了？|nǐ duō dà le|Bạn bao nhiêu tuổi rồi?
                李 老师 今年 多 大 了？|Lǐ lǎoshī jīnnián duō dà le|Cô Lý năm nay bao nhiêu tuổi rồi?` }
    ],
    order: `你 家 有 几 口 人|nǐ jiā yǒu jǐ kǒu rén|Nhà bạn có mấy người?
        她 女儿 今年 六 岁 了|tā nǚ’ér jīnnián liù suì le|Con gái cô ấy năm nay sáu tuổi rồi. // 今年 她 女儿 六 岁 了
        我 家 有 四 口 人|wǒ jiā yǒu sì kǒu rén|Nhà tôi có bốn người.
        你 今年 多 大 了|nǐ jīnnián duō dà le|Năm nay bạn bao nhiêu tuổi rồi? // 今年 你 多 大 了`,
    sound: [{ title: 'Bật hơi và không bật hơi', text: 'p t k q c ch bật luồng hơi mạnh, còn b d g j z zh thì không. Để tờ giấy trước miệng: đọc pa thì giấy rung, đọc ba thì không.',
        items: ['bā|ba1|tám', 'pā|pa1|nằm sấp', 'dà|da4|to', 'tà|ta4|giẫm'], link: 'chinese_sounds.html' },
    { title: 'Âm cuốn lưỡi 儿 và dấu cách âm', text: '儿 sau một từ có thể nhập vào âm trước thành -r: 哪儿 đọc nǎr. Trong 女儿 thì 儿 là một âm riêng, nên pinyin có dấu cách: nǚ’ér.', items: ['nǚ’ér|女儿|con gái'], link: 'chinese_pinyin.html' }],
    chars: '水女了大',
    writing: [{ title: 'Ngoài trước trong sau, giữa trước hai bên sau', text: 'Chữ 月 viết khung ngoài rồi mới viết bên trong. Chữ 小 và 水 viết nét giữa trước, rồi hai bên.' }]
}),
lesson({
    id: 6, hanzi: '我会说汉语', pinyin: 'Wǒ huì shuō Hànyǔ', title: 'Tôi biết nói tiếng Trung', goal: 'Nói mình biết làm gì, khen ngon, hỏi cách viết.',
    words: `
        会|huì|nn|biết (nhờ học); sẽ
        说|shuō|đgt|nói
        妈妈|māma|dt|mẹ
        菜|cài|dt|món ăn; rau
        很|hěn|pt|rất
        好吃|hǎochī|tt|ngon
        做|zuò|đgt|làm, nấu
        写|xiě|đgt|viết
        汉字|Hànzì|dt|chữ Hán
        字|zì|dt|chữ
        怎么|zěnme|đt|thế nào, bằng cách nào
        读|dú|đgt|đọc`,
    dialogues: [`Bạn biết tiếng Trung à?
        A: 你 会 说 汉语 吗？|nǐ huì shuō Hànyǔ ma|Bạn biết nói tiếng Trung không?
        B: 我 会 说，不 会 写 汉字。你 呢？|wǒ huì shuō bú huì xiě Hànzì nǐ ne|Mình biết nói, không biết viết chữ Hán. Còn bạn?
        A: 我 会 写 汉字。|wǒ huì xiě Hànzì|Mình biết viết chữ Hán.`,
    `Món ăn của mẹ
        A: 你 会 做 菜 吗？|nǐ huì zuò cài ma|Bạn biết nấu ăn không?
        B: 不 会。我 妈妈 会 做 中国 菜。|bú huì wǒ māma huì zuò Zhōngguó cài|Không biết. Mẹ mình biết nấu món Trung Quốc.
        A: 你 妈妈 的 菜 好吃 吗？|nǐ māma de cài hǎochī ma|Món mẹ bạn nấu có ngon không?
        B: 很 好吃！|hěn hǎochī|Rất ngon!`,
    `Tên bằng chữ Hán
        A: 你 有 汉语 名字 吗？|nǐ yǒu Hànyǔ míngzi ma|Bạn có tên tiếng Trung không?
        B: 有，我 叫 兰兰。|yǒu wǒ jiào Lánlan|Có, mình tên là Lan Lan.
        A: “兰” 字 怎么 写？|lán zì zěnme xiě|Chữ “Lan” viết thế nào?
        B: 对不起，我 会 读，不 会 写。|duìbuqǐ wǒ huì dú bú huì xiě|Xin lỗi, mình biết đọc, không biết viết.`],
    grammar: [
        { topic: 'kha', title: 'Biết làm gì với 会', formula: '会 / 不会 + động từ', text: '会 chỉ kỹ năng có được nhờ học: nói ngoại ngữ, nấu ăn, viết chữ. Phủ định là 不会, đọc bú huì.',
            examples: `我 会 说 汉语。|wǒ huì shuō Hànyǔ|Tôi biết nói tiếng Trung.
                他 不 会 做 菜。|tā bú huì zuò cài|Anh ấy không biết nấu ăn.` },
        { topic: 'cau', title: 'Câu tả với tính từ', formula: 'chủ ngữ + 很 + tính từ', text: 'Tính từ đứng thẳng sau chủ ngữ, không dùng 是. Câu khẳng định thường cần 很, nhiều khi chỉ để câu trọn vẹn chứ không hẳn là “rất”. Phủ định thay 很 bằng 不.',
            examples: `中国 菜 很 好吃。|Zhōngguó cài hěn hǎochī|Món Trung Quốc ngon.
                我 的 汉语 不 好。|wǒ de Hànyǔ bù hǎo|Tiếng Trung của tôi không tốt.` },
        { topic: 'hoi', title: 'Hỏi cách làm với 怎么', formula: '怎么 + động từ', text: '怎么 đứng ngay trước động từ để hỏi cách làm.',
            examples: `你 的 名字 怎么 写？|nǐ de míngzi zěnme xiě|Tên của bạn viết thế nào?
                汉语 怎么 说？|Hànyǔ zěnme shuō|Tiếng Trung nói thế nào?` }
    ],
    order: `你 会 说 汉语 吗|nǐ huì shuō Hànyǔ ma|Bạn biết nói tiếng Trung không?
        我 不 会 写 汉字|wǒ bú huì xiě Hànzì|Tôi không biết viết chữ Hán.
        中国 菜 很 好吃|Zhōngguó cài hěn hǎochī|Món Trung Quốc rất ngon.
        你 的 名字 怎么 写|nǐ de míngzi zěnme xiě|Tên của bạn viết thế nào?`,
    sound: [{ title: 'Thanh 1 đi với các thanh khác', text: 'Giữ thanh 1 cao và đều, rồi mới chuyển sang thanh sau. Thanh 3 ở cuối từ đọc thấp, không cần uốn lên nhiều.',
        items: ['fēijī|fei1 ji1|máy bay', 'Zhōngguó|zhong1 guo2|Trung Quốc', 'jīchǎng|ji1 chang3|sân bay', 'gāoxìng|gao1 xing4|vui'], link: 'chinese_tones.html' }],
    chars: '东我西',
    writing: [{ title: 'Chữ đơn và chữ ghép', text: 'Chữ đơn chỉ có một phần, như 人. Chữ ghép có hai phần trở lên, như 你. Phần lớn chữ Hán là chữ ghép.' }]
}),
lesson({
    id: 7, hanzi: '今天几号？', pinyin: 'Jīntiān jǐ hào?', title: 'Hôm nay là ngày mấy?', goal: 'Nói ngày, tháng, thứ và đi đâu làm gì.',
    words: `
        请|qǐng|đgt|mời, xin
        问|wèn|đgt|hỏi
        今天|jīntiān|dt|hôm nay
        号|hào|dt|ngày (trong tháng); số
        月|yuè|dt|tháng
        星期|xīngqī|dt|tuần, thứ
        昨天|zuótiān|dt|hôm qua
        明天|míngtiān|dt|ngày mai
        去|qù|đgt|đi (đến)
        学校|xuéxiào|dt|trường học
        看|kàn|đgt|xem, nhìn, đọc
        书|shū|dt|sách`,
    dialogues: [`Hỏi ngày
        A: 请问，今天 几 月 几 号？|qǐngwèn jīntiān jǐ yuè jǐ hào|Cho hỏi, hôm nay là ngày mấy tháng mấy?
        B: 今天 十二 月 五 号。|jīntiān shí’èr yuè wǔ hào|Hôm nay là ngày 5 tháng 12.
        A: 星期 几？|xīngqī jǐ|Thứ mấy?
        B: 星期 六。|xīngqī liù|Thứ bảy.`,
    `Lẫn ngày
        A: 昨天 是 星期 几？|zuótiān shì xīngqī jǐ|Hôm qua là thứ mấy?
        B: 昨天 星期 四。|zuótiān xīngqī sì|Hôm qua thứ năm.
        A: 明天 呢？|míngtiān ne|Còn ngày mai?
        B: 明天 星期 六。|míngtiān xīngqī liù|Ngày mai thứ bảy.`,
    `Kế hoạch ngày mai
        A: 明天 你 去 学校 吗？|míngtiān nǐ qù xuéxiào ma|Ngày mai bạn có đến trường không?
        B: 不 去，明天 是 星期 日。|bú qù míngtiān shì xīngqī rì|Không đi, mai là chủ nhật.
        A: 你 去 做 什么？|nǐ qù zuò shénme|Bạn đi làm gì?
        B: 我 去 朋友 家 看 书。|wǒ qù péngyou jiā kàn shū|Mình đến nhà bạn đọc sách.`],
    grammar: [
        { topic: 'gio', title: 'Ngày, tháng, thứ', formula: 'tháng 月 + ngày 号 + 星期 + thứ', text: 'Nói từ lớn đến nhỏ, ngược với tiếng Việt. Thứ hai là 星期一, thứ ba là 星期二: lấy số thứ của tiếng Việt trừ đi một. Chủ nhật là 星期日 hoặc 星期天.',
            examples: `十二 月 五 号，星期 六|shí’èr yuè wǔ hào xīngqī liù|thứ bảy, ngày 5 tháng 12
                今天 星期 几？|jīntiān xīngqī jǐ|Hôm nay thứ mấy?` },
        { topic: 'cau', title: 'Câu không cần 是', formula: 'chủ ngữ + ngày / tuổi / giờ', text: 'Khi nói ngày, tuổi và giờ, có thể bỏ 是. Nhưng câu phủ định thì phải có 不是.',
            examples: `明天 星期 三。|míngtiān xīngqī sān|Ngày mai thứ tư.
                今天 不 是 星期 一。|jīntiān bú shì xīngqī yī|Hôm nay không phải thứ hai.` },
        { topic: 'cau', title: 'Đi đâu làm gì', formula: '去 + nơi + động từ', text: 'Hai động từ nối nhau, việc sau là mục đích của việc trước. Thứ tự giống tiếng Việt.',
            examples: `我 去 学校 看 书。|wǒ qù xuéxiào kàn shū|Tôi đến trường đọc sách.
                他 去 朋友 家 做 菜。|tā qù péngyou jiā zuò cài|Anh ấy đến nhà bạn nấu ăn.` }
    ],
    order: `今天 几 月 几 号|jīntiān jǐ yuè jǐ hào|Hôm nay là ngày mấy tháng mấy?
        昨天 是 星期 四|zuótiān shì xīngqī sì|Hôm qua là thứ năm.
        我 去 学校 看 书|wǒ qù xuéxiào kàn shū|Tôi đến trường đọc sách.
        明天 你 去 学校 吗|míngtiān nǐ qù xuéxiào ma|Ngày mai bạn có đến trường không? // 你 明天 去 学校 吗`,
    sound: [{ title: 'Thanh 2 đi với các thanh khác', text: 'Thanh 2 đi lên như đang hỏi lại. Lên đủ cao rồi mới sang âm sau.',
        items: ['zuótiān|zuo2 tian1|hôm qua', 'xuéxí|xue2 xi2|học', 'píngguǒ|ping2 guo3|táo', 'xuéxiào|xue2 xiao4|trường học'], link: 'chinese_tones.html' }],
    chars: '四五书',
    writing: [{ title: 'Bên trái và bên phải', text: 'Chữ ghép hay chia trái, phải như 你, 好; hoặc trái, giữa, phải như 谢.' },
        { title: 'Bộ 氵 và bộ 讠', text: '氵 (ba chấm thủy) gợi nước: 汉, 没. 讠 (ngôn) gợi lời nói: 说, 请, 谁.' }]
}),
lesson({
    id: 8, hanzi: '我想喝茶', pinyin: 'Wǒ xiǎng hē chá', title: 'Tôi muốn uống trà', goal: 'Gọi món, đi mua đồ và hỏi giá.',
    words: `
        想|xiǎng|nn|muốn, định
        喝|hē|đgt|uống
        茶|chá|dt|trà
        吃|chī|đgt|ăn
        米饭|mǐfàn|dt|cơm
        下午|xiàwǔ|dt|buổi chiều
        商店|shāngdiàn|dt|cửa hàng
        买|mǎi|đgt|mua
        个|gè|lt|cái, người (lượng từ chung)
        杯子|bēizi|dt|cái cốc, ly
        这|zhè|đt|này, đây
        多少|duōshao|đt|bao nhiêu
        钱|qián|dt|tiền
        块|kuài|lt|đồng (tệ)
        那|nà|đt|kia, đó
        +两|liǎng|st|hai (trước lượng từ)`,
    dialogues: [`Ở quán ăn
        A: 你 想 吃 什么？|nǐ xiǎng chī shénme|Bạn muốn ăn gì?
        B: 我 想 吃 中国 菜。你 呢？|wǒ xiǎng chī Zhōngguó cài nǐ ne|Mình muốn ăn món Trung Quốc. Còn bạn?
        A: 我 想 吃 米饭，喝 茶。|wǒ xiǎng chī mǐfàn hē chá|Mình muốn ăn cơm, uống trà.`,
    `Rủ đi mua đồ
        A: 下午 我 去 商店，你 去 吗？|xiàwǔ wǒ qù shāngdiàn nǐ qù ma|Chiều mình đi cửa hàng, bạn đi không?
        B: 去。你 想 买 什么？|qù nǐ xiǎng mǎi shénme|Đi. Bạn muốn mua gì?
        A: 我 想 买 两 个 杯子。|wǒ xiǎng mǎi liǎng gè bēizi|Mình muốn mua hai cái cốc.`,
    `Hỏi giá
        A: 这 个 杯子 多少 钱？|zhè ge bēizi duōshao qián|Cái cốc này bao nhiêu tiền?
        B: 十五 块。|shíwǔ kuài|15 tệ.
        A: 那 个 呢？|nà ge ne|Còn cái kia?
        B: 那 个 二十 块。|nà ge èrshí kuài|Cái kia 20 tệ.
        A: 我 买 这 个，谢谢！|wǒ mǎi zhè ge xièxie|Tôi mua cái này, cảm ơn!`],
    grammar: [
        { topic: 'kha', title: 'Muốn làm gì với 想', formula: '想 / 不想 + động từ', text: '想 đứng trước động từ, nói điều mình muốn hoặc định làm.',
            examples: `我 想 喝 茶。|wǒ xiǎng hē chá|Tôi muốn uống trà.
                我 不 想 去 商店。|wǒ bù xiǎng qù shāngdiàn|Tôi không muốn đi cửa hàng.` },
        { topic: 'hoi', title: 'Hỏi “bao nhiêu” với 多少', formula: '多少 (+ lượng từ) + danh từ', text: '多少 hỏi số lượng lớn hoặc chưa rõ, lượng từ phía sau có thể bỏ. Hỏi giá thì nói 多少钱？',
            examples: `你们 学校 有 多少 学生？|nǐmen xuéxiào yǒu duōshao xuésheng|Trường các bạn có bao nhiêu học sinh?
                这 个 杯子 多少 钱？|zhè ge bēizi duōshao qián|Cái cốc này bao nhiêu tiền?` },
        { topic: 'tu', title: 'Lượng từ 个 và 口', formula: 'số / 这 / 那 + lượng từ + danh từ', text: 'Giữa số và danh từ luôn có lượng từ. 个 dùng được cho phần lớn danh từ. 口 dùng khi đếm người trong nhà. Trước lượng từ, số hai là 两 chứ không phải 二.',
            examples: `三 个 学生|sān gè xuésheng|ba học sinh
                那 个 杯子|nà ge bēizi|cái cốc kia` },
        { topic: 'so', title: 'Nói số tiền', formula: 'số + 块 (钱)', text: 'Đơn vị viết trên tiền là 元 yuán, khi nói thường dùng 块.',
            examples: `五 块 钱|wǔ kuài qián|5 tệ
                二十八 块|èrshíbā kuài|28 tệ` }
    ],
    order: `你 想 喝 什么|nǐ xiǎng hē shénme|Bạn muốn uống gì?
        我 想 买 两 个 杯子|wǒ xiǎng mǎi liǎng gè bēizi|Tôi muốn mua hai cái cốc.
        这 个 杯子 多少 钱|zhè ge bēizi duōshao qián|Cái cốc này bao nhiêu tiền?
        我 不 想 去 商店|wǒ bù xiǎng qù shāngdiàn|Tôi không muốn đi cửa hàng.`,
    sound: [{ title: 'Thanh 3 đi với các thanh khác', text: 'Trước thanh 1, 2, 4, thanh 3 chỉ đọc nửa đầu: xuống thấp rồi giữ, không uốn lên. Trước thanh 3 khác thì đọc thành thanh 2.',
        items: ['lǎoshī|lao3 shi1|giáo viên', 'Měiguó|mei3 guo2|nước Mỹ', 'shuǐguǒ|shui2 guo3|trái cây', 'mǐfàn|mi3 fan4|cơm'], link: 'chinese_tones.html' }],
    chars: '少个',
    writing: [{ title: 'Bên trên và bên dưới', text: 'Chữ ghép cũng chia trên, dưới như 爸, 字; hoặc trên, giữa, dưới như 茶.' },
        { title: 'Bộ 钅 và bộ 口', text: '钅 (kim) gợi kim loại, tiền bạc: 钱. 口 (khẩu) gợi miệng: 吃, 喝, 吗, 呢.' }]
}),
lesson({
    id: 9, hanzi: '你儿子在哪儿工作？', pinyin: 'Nǐ érzi zài nǎr gōngzuò?', title: 'Con trai anh làm việc ở đâu?', goal: 'Hỏi người và vật ở đâu, nói nơi làm việc.',
    words: `
        小|xiǎo|tt|nhỏ, bé
        猫|māo|dt|mèo
        在|zài|đgt|ở; đang
        那儿|nàr|đt|chỗ đó, đằng kia|~na4 er2
        狗|gǒu|dt|chó
        椅子|yǐzi|dt|ghế
        下面|xiàmiàn|dt|bên dưới
        哪儿|nǎr|đt|đâu, chỗ nào|~na3 er2
        工作|gōngzuò|đgt|làm việc; công việc
        儿子|érzi|dt|con trai
        医院|yīyuàn|dt|bệnh viện
        医生|yīshēng|dt|bác sĩ
        爸爸|bàba|dt|bố`,
    dialogues: [`Tìm mèo
        A: 我 的 猫 呢？|wǒ de māo ne|Con mèo của mình đâu rồi?
        B: 在 椅子 下面。|zài yǐzi xiàmiàn|Ở dưới ghế.
        A: 小 狗 在 哪儿？|xiǎo gǒu zài nǎr|Con chó con ở đâu?
        B: 小 狗 在 那儿。|xiǎo gǒu zài nàr|Con chó con ở đằng kia.`,
    `Nghề của bố
        A: 你 爸爸 在 哪儿 工作？|nǐ bàba zài nǎr gōngzuò|Bố bạn làm việc ở đâu?
        B: 他 在 医院 工作。|tā zài yīyuàn gōngzuò|Bố mình làm ở bệnh viện.
        A: 他 是 医生 吗？|tā shì yīshēng ma|Bác là bác sĩ à?
        B: 是，他 是 医生。|shì tā shì yīshēng|Ừ, bố mình là bác sĩ.`,
    `Con trai không có nhà
        A: 你 儿子 在 家 吗？|nǐ érzi zài jiā ma|Con trai anh có nhà không?
        B: 不 在，他 在 学校。|bú zài tā zài xuéxiào|Không, nó ở trường.
        A: 他 在 学校 做 什么？|tā zài xuéxiào zuò shénme|Cháu làm gì ở trường?
        B: 他 在 学校 看 书。|tā zài xuéxiào kàn shū|Nó đọc sách ở trường.`],
    grammar: [
        { topic: 'noi', title: 'Ở đâu với 在', formula: 'người / vật + 在 + nơi chốn', text: '在 làm động từ chính nghĩa là “ở”. Từ chỉ vị trí đứng sau danh từ, ngược với tiếng Việt: “dưới ghế” là 椅子下面.',
            examples: `我 妈妈 在 家。|wǒ māma zài jiā|Mẹ tôi ở nhà.
                猫 在 椅子 下面。|māo zài yǐzi xiàmiàn|Con mèo ở dưới ghế.` },
        { topic: 'hoi', title: 'Hỏi “đâu” với 哪儿', formula: '… 在哪儿？', text: '哪儿 đứng đúng chỗ của nơi chốn trong câu trả lời. Đừng nhầm với 那儿 (thanh 4), nghĩa là “chỗ đó”.',
            examples: `你 在 哪儿？|nǐ zài nǎr|Bạn ở đâu?
                你 去 哪儿？|nǐ qù nǎr|Bạn đi đâu?` },
        { topic: 'noi', title: 'Làm gì ở đâu', formula: '在 + nơi chốn + động từ', text: 'Tiếng Việt nói “làm việc ở bệnh viện”, tiếng Trung đặt nơi chốn trước động từ: 在医院工作.',
            examples: `她 在 商店 工作。|tā zài shāngdiàn gōngzuò|Cô ấy làm việc ở cửa hàng.
                我 在 家 吃 米饭。|wǒ zài jiā chī mǐfàn|Tôi ăn cơm ở nhà.` },
        { topic: 'hoi', title: 'Tìm đồ với 呢', formula: 'người / vật + 呢？', text: 'Khi tìm thứ gì, chỉ cần gọi tên nó rồi thêm 呢, nghĩa là “… đâu rồi?”.',
            examples: `我 的 杯子 呢？|wǒ de bēizi ne|Cái cốc của tôi đâu rồi?
                你 爸爸 呢？|nǐ bàba ne|Bố bạn đâu rồi?` }
    ],
    order: `你 爸爸 在 哪儿 工作|nǐ bàba zài nǎr gōngzuò|Bố bạn làm việc ở đâu?
        小 猫 在 椅子 下面|xiǎo māo zài yǐzi xiàmiàn|Con mèo con ở dưới ghế.
        她 在 医院 工作|tā zài yīyuàn gōngzuò|Cô ấy làm việc ở bệnh viện.
        我 儿子 不 在 家|wǒ érzi bú zài jiā|Con trai tôi không ở nhà.`,
    sound: [{ title: 'Thanh 4 đi với các thanh khác', text: 'Thanh 4 rơi nhanh và dứt khoát. Hai thanh 4 liền nhau thì âm trước không rơi hẳn xuống đáy.',
        items: ['miànbāo|mian4 bao1|bánh mì', 'dàxué|da4 xue2|đại học', 'diànyǐng|dian4 ying3|phim', 'zàijiàn|zai4 jian4|tạm biệt'], link: 'chinese_tones.html' }],
    chars: '在子工',
    writing: [{ title: 'Bao một nửa', text: 'Một phần ôm lấy phần kia ở hai hoặc ba phía, như 这, 医, 问.' },
        { title: 'Bộ 辶 và bộ 门', text: '辶 (sước) gợi đi lại: 这. Bộ này viết sau cùng. 门 (môn) gợi cửa: 问.' }]
}),
lesson({
    id: 10, hanzi: '我能坐这儿吗？', pinyin: 'Wǒ néng zuò zhèr ma?', title: 'Tôi ngồi đây được không?', goal: 'Nói chỗ nào có gì, xin phép và mời.',
    words: `
        桌子|zhuōzi|dt|bàn
        上|shàng|dt|trên
        电脑|diànnǎo|dt|máy tính
        和|hé|liên|và
        本|běn|lt|quyển, cuốn
        里|lǐ|dt|trong
        前面|qiánmiàn|dt|phía trước
        后面|hòumiàn|dt|phía sau
        这儿|zhèr|đt|chỗ này, ở đây|~zhe4 er2
        没有|méiyǒu|đgt|không có
        没|méi|pt|không, chưa
        能|néng|nn|có thể
        坐|zuò|đgt|ngồi; đi (xe, máy bay)`,
    dialogues: [`Quyển sách ở đâu?
        A: 我 的 书 在 哪儿？|wǒ de shū zài nǎr|Sách của mình ở đâu?
        B: 在 桌子 上。|zài zhuōzi shang|Ở trên bàn.
        A: 桌子 上 没有 书。|zhuōzi shang méiyǒu shū|Trên bàn không có sách.
        B: 椅子 上 有 一 本 书，是 你 的 吗？|yǐzi shang yǒu yì běn shū shì nǐ de ma|Trên ghế có một quyển sách, của bạn à?`,
    `Quanh trường
        A: 学校 前面 有 什么？|xuéxiào qiánmiàn yǒu shénme|Trước trường có gì?
        B: 有 一 个 商店 和 一 个 医院。|yǒu yí ge shāngdiàn hé yí ge yīyuàn|Có một cửa hàng và một bệnh viện.
        A: 后面 呢？|hòumiàn ne|Còn phía sau?
        B: 后面 没有 商店。|hòumiàn méiyǒu shāngdiàn|Phía sau không có cửa hàng.`,
    `Tìm chỗ ngồi
        A: 请问，我 能 坐 这儿 吗？|qǐngwèn wǒ néng zuò zhèr ma|Cho hỏi, tôi ngồi đây được không?
        B: 对不起，这儿 有 人。|duìbuqǐ zhèr yǒu rén|Xin lỗi, chỗ này có người rồi.
        A: 那儿 呢？|nàr ne|Còn chỗ kia?
        B: 那儿 没有 人，请 坐。|nàr méiyǒu rén qǐng zuò|Chỗ kia không có ai, mời ngồi.`],
    grammar: [
        { topic: 'noi', title: 'Chỗ nào có gì với 有', formula: 'nơi chốn + 有 / 没有 + vật', text: '有 nói ở một nơi có thứ gì. Phủ định là 没有, không dùng 不有, và sau 没有 thường không nêu số lượng.',
            examples: `桌子 上 有 一 个 电脑。|zhuōzi shang yǒu yí ge diànnǎo|Trên bàn có một cái máy tính.
                学校 里 没有 商店。|xuéxiào li méiyǒu shāngdiàn|Trong trường không có cửa hàng.` },
        { topic: 'tu', title: '“Và” với 和', formula: 'A + 和 + B', text: '和 nối danh từ và đại từ. Không dùng 和 để nối hai câu như “và” của tiếng Việt.',
            examples: `爸爸 和 妈妈 在 家。|bàba hé māma zài jiā|Bố và mẹ ở nhà.
                我 有 猫 和 狗。|wǒ yǒu māo hé gǒu|Tôi có mèo và chó.` },
        { topic: 'kha', title: 'Có thể, được phép với 能', formula: '能 / 不能 + động từ', text: '能 nói về khả năng hoặc sự cho phép. 能……吗？ là cách xin phép lịch sự. Kỹ năng phải học thì dùng 会.',
            examples: `我 能 看 你 的 书 吗？|wǒ néng kàn nǐ de shū ma|Tôi xem sách của bạn được không?
                明天 我 不 能 去。|míngtiān wǒ bù néng qù|Ngày mai tôi không đi được.` },
        { topic: 'cau', title: 'Mời và nhờ với 请', formula: '请 + động từ', text: 'Đặt 请 trước động từ để mời hoặc nhờ một cách lịch sự.',
            examples: `请 坐！|qǐng zuò|Mời ngồi!
                请 喝 茶。|qǐng hē chá|Mời uống trà.` }
    ],
    order: `我 能 坐 这儿 吗|wǒ néng zuò zhèr ma|Tôi ngồi đây được không?
        桌子 上 有 一 本 书|zhuōzi shang yǒu yì běn shū|Trên bàn có một quyển sách.
        学校 里 没有 商店|xuéxiào li méiyǒu shāngdiàn|Trong trường không có cửa hàng.
        我 能 看 你 的 书 吗|wǒ néng kàn nǐ de shū ma|Tôi xem sách của bạn được không?`,
    sound: [{ title: 'Độ cao của thanh nhẹ', text: 'Sau thanh 1, 2 và 4, thanh nhẹ đọc thấp hơn âm trước. Sau thanh 3, thanh nhẹ lại hơi cao hơn. Các đuôi 们, 子 và âm thứ hai của từ láy như 妈妈 thường mang thanh nhẹ.',
        items: ['zhuōzi|桌子|bàn', 'yǐzi|椅子|ghế', 'wǒmen|我们|chúng tôi', 'bàba|爸爸|bố'], link: 'chinese_tones.html' }],
    chars: '上下本末',
    writing: [{ title: 'Bao kín bốn phía', text: 'Khung ngoài viết trước, phần trong viết tiếp, nét đáy đóng sau cùng: 四, 国, 回.' },
        { title: 'Bộ 囗 và bộ 礻', text: '囗 (vi) là khung bao quanh, to hơn chữ 口: 国. 礻 (thị) gợi thần linh, cúng lễ: 视, 祝.' }]
}),
lesson({
    id: 11, hanzi: '现在几点？', pinyin: 'Xiànzài jǐ diǎn?', title: 'Bây giờ là mấy giờ?', goal: 'Nói giờ và hẹn thời gian.',
    words: `
        现在|xiànzài|dt|bây giờ
        点|diǎn|lt|giờ (trên đồng hồ)
        分|fēn|lt|phút (trên đồng hồ)
        中午|zhōngwǔ|dt|buổi trưa
        吃饭|chī fàn|đgt|ăn cơm|chi1 fan4
        时候|shíhou|dt|lúc, khi
        回|huí|đgt|về
        我们|wǒmen|đt|chúng tôi, chúng ta
        电影|diànyǐng|dt|phim
        住|zhù|đgt|ở, sống
        前|qián|dt|trước
        北京|Běijīng|tr|Bắc Kinh|bei3 jing1`,
    dialogues: [`Sắp đến giờ trưa
        A: 现在 几 点 了？|xiànzài jǐ diǎn le|Mấy giờ rồi?
        B: 十一 点 二十 分。|shíyī diǎn èrshí fēn|11 giờ 20 phút.
        A: 你 中午 几 点 吃饭？|nǐ zhōngwǔ jǐ diǎn chīfàn|Buổi trưa mấy giờ bạn ăn cơm?
        B: 十二 点。|shí’èr diǎn|12 giờ.`,
    `Hẹn xem phim
        A: 你 什么 时候 回 家？|nǐ shénme shíhou huí jiā|Khi nào bạn về nhà?
        B: 下午 六 点 前 回 家。|xiàwǔ liù diǎn qián huí jiā|Trước 6 giờ chiều mình về.
        A: 我们 几 点 去 看 电影？|wǒmen jǐ diǎn qù kàn diànyǐng|Mấy giờ chúng mình đi xem phim?
        B: 七 点 三十 分。|qī diǎn sānshí fēn|7 giờ 30.`,
    `Đi thăm bố
        A: 你 爸爸 住 在 哪儿？|nǐ bàba zhù zài nǎr|Bố bạn sống ở đâu?
        B: 他 住 在 北京。|tā zhù zài Běijīng|Bố mình sống ở Bắc Kinh.
        A: 你 什么 时候 去 北京？|nǐ shénme shíhou qù Běijīng|Khi nào bạn đi Bắc Kinh?
        B: 星期 五 去，星期 日 回 家。|xīngqī wǔ qù xīngqī rì huí jiā|Thứ sáu đi, chủ nhật về nhà.`],
    grammar: [
        { topic: 'gio', title: 'Nói giờ', formula: 'giờ 点 + phút 分', text: 'Nói từ lớn đến nhỏ. Hai giờ là 两点, không phải 二点. Muốn nói rõ buổi, đặt 上午, 中午, 下午 trước giờ. Phút dưới 10 thêm 零 líng: 两点零五分.',
            examples: `五 点 三十 分|wǔ diǎn sānshí fēn|5 giờ 30 phút
                下午 两 点|xiàwǔ liǎng diǎn|2 giờ chiều` },
        { topic: 'gio', title: 'Vị trí của từ chỉ thời gian', formula: 'chủ ngữ + thời gian + động từ', text: 'Thời gian đứng sau chủ ngữ hoặc đầu câu, luôn trước động từ. Tiếng Việt nói “tôi về nhà lúc 6 giờ”, tiếng Trung nói 我六点回家.',
            examples: `我 七 点 去 学校。|wǒ qī diǎn qù xuéxiào|Tôi đến trường lúc 7 giờ.
                中午 我们 吃 米饭。|zhōngwǔ wǒmen chī mǐfàn|Buổi trưa chúng tôi ăn cơm.` },
        { topic: 'gio', title: 'Trước một mốc với 前', formula: 'mốc thời gian + 前', text: '前 đứng sau mốc thời gian, ngược với tiếng Việt: “trước 8 giờ” là 八点前.',
            examples: `八 点 前 回 家|bā diǎn qián huí jiā|về nhà trước 8 giờ
                三 天 前|sān tiān qián|ba ngày trước` },
        { topic: 'hoi', title: 'Hỏi “khi nào”', formula: '… 什么时候 + động từ？', text: '什么时候 đứng ở chỗ của từ chỉ thời gian, tức là trước động từ.',
            examples: `你 什么 时候 去 北京？|nǐ shénme shíhou qù Běijīng|Khi nào bạn đi Bắc Kinh?` }
    ],
    order: `你 什么 时候 回 家|nǐ shénme shíhou huí jiā|Khi nào bạn về nhà?
        我们 七 点 去 看 电影|wǒmen qī diǎn qù kàn diànyǐng|Chúng tôi đi xem phim lúc 7 giờ. // 七 点 我们 去 看 电影
        他 住 在 北京|tā zhù zài Běijīng|Anh ấy sống ở Bắc Kinh.
        你 中午 几 点 吃饭|nǐ zhōngwǔ jǐ diǎn chīfàn|Buổi trưa mấy giờ bạn ăn cơm? // 中午 你 几 点 吃饭`,
    sound: [{ title: 'Thanh nhẹ làm đổi nghĩa', text: 'Cùng hai chữ, đọc thanh nhẹ hay không có thể ra từ khác. 东西 đọc dōngxi là “đồ đạc”, đọc dōngxī là “đông và tây”.',
        items: ['dōngxi|东西|đồ đạc', 'dōngxī|dong1 xi1|đông tây'], link: 'chinese_tones.html' }],
    chars: '午电',
    writing: [{ title: 'Bộ 阝 và bộ 亻', text: '阝 bên trái (phụ) gợi gò đất: 院. 阝 bên phải (ấp) gợi vùng đất có người ở: 都. 亻 (nhân đứng) gợi người: 你, 他, 们, 住.' }]
}),
lesson({
    id: 12, hanzi: '明天天气怎么样？', pinyin: 'Míngtiān tiānqì zěnmeyàng?', title: 'Ngày mai thời tiết thế nào?', goal: 'Nói về thời tiết và sức khỏe.',
    words: `
        天气|tiānqì|dt|thời tiết
        怎么样|zěnmeyàng|đt|thế nào
        太|tài|pt|quá, lắm
        热|rè|tt|nóng
        冷|lěng|tt|lạnh
        下雨|xià yǔ|đgt|mưa|xia4 yu3
        小姐|xiǎojiě|dt|cô (cách gọi)
        来|lái|đgt|đến
        身体|shēntǐ|dt|cơ thể, sức khỏe
        爱|ài|đgt|yêu, thích
        些|xiē|lt|một ít, vài
        水果|shuǐguǒ|dt|trái cây
        水|shuǐ|dt|nước`,
    dialogues: [`Trời lạnh quá
        A: 今天 天气 怎么样？|jīntiān tiānqì zěnmeyàng|Hôm nay thời tiết thế nào?
        B: 太 冷 了！|tài lěng le|Lạnh quá!
        A: 明天 呢？|míngtiān ne|Còn ngày mai?
        B: 明天 天气 很 好，不 冷。|míngtiān tiānqì hěn hǎo bù lěng|Ngày mai thời tiết đẹp, không lạnh.`,
    `Chiều có mưa không?
        A: 下午 会 下雨 吗？|xiàwǔ huì xiàyǔ ma|Chiều có mưa không?
        B: 会 下雨。|huì xiàyǔ|Sẽ mưa đấy.
        A: 王 小姐 会 来 吗？|Wáng xiǎojiě huì lái ma|Cô Vương có đến không?
        B: 她 不 会 来。|tā bú huì lái|Cô ấy sẽ không đến.`,
    `Hỏi thăm sức khỏe
        A: 你 身体 怎么样？|nǐ shēntǐ zěnmeyàng|Bạn có khỏe không?
        B: 我 身体 不 太 好，天气 太 热 了。|wǒ shēntǐ bú tài hǎo tiānqì tài rè le|Mình không khỏe lắm, trời nóng quá.
        A: 多 喝 水，吃 些 水果。|duō hē shuǐ chī xiē shuǐguǒ|Uống nhiều nước, ăn ít trái cây vào.
        B: 我 很 爱 吃 水果。|wǒ hěn ài chī shuǐguǒ|Mình rất thích ăn trái cây.`],
    grammar: [
        { topic: 'hoi', title: 'Hỏi “thế nào” với 怎么样', formula: '… 怎么样？', text: '怎么样 đứng cuối câu, hỏi tình hình hoặc ý kiến. Khác với 怎么 đứng trước động từ để hỏi cách làm.',
            examples: `你 的 工作 怎么样？|nǐ de gōngzuò zěnmeyàng|Công việc của bạn thế nào?
                这 个 菜 怎么样？|zhè ge cài zěnmeyàng|Món này thế nào?` },
        { topic: 'cau', title: 'Nêu người trước, tả sau', formula: 'chủ đề + (phần của nó + tính từ)', text: 'Nêu người hoặc vật trước, rồi tả một phần của nó. 我身体很好 nghĩa là “tôi, sức khỏe tốt”.',
            examples: `我 妈妈 身体 很 好。|wǒ māma shēntǐ hěn hǎo|Mẹ tôi khỏe.
                北京 天气 太 冷 了。|Běijīng tiānqì tài lěng le|Bắc Kinh trời lạnh quá.` },
        { topic: 'tu', title: '“Quá” với 太', formula: '太 + tính từ + 了 · 不太 + tính từ', text: 'Câu khẳng định có 太 thường kết thúc bằng 了. Câu phủ định 不太 nghĩa là “không … lắm” và không có 了.',
            examples: `太 好吃 了！|tài hǎochī le|Ngon quá!
                今天 不 太 热。|jīntiān bú tài rè|Hôm nay không nóng lắm.` },
        { topic: 'kha', title: '会 nói về việc sẽ xảy ra', formula: '会 / 不会 + động từ', text: 'Ngoài nghĩa “biết làm”, 会 còn chỉ khả năng một việc sẽ xảy ra.',
            examples: `明天 会 下雨 吗？|míngtiān huì xiàyǔ ma|Ngày mai có mưa không?
                爸爸 八 点 前 会 回 家。|bàba bā diǎn qián huì huí jiā|Bố sẽ về nhà trước 8 giờ.` }
    ],
    order: `明天 天气 怎么样|míngtiān tiānqì zěnmeyàng|Ngày mai thời tiết thế nào?
        今天 太 热 了|jīntiān tài rè le|Hôm nay nóng quá.
        下午 会 下雨 吗|xiàwǔ huì xiàyǔ ma|Chiều có mưa không?
        我 身体 不 太 好|wǒ shēntǐ bú tài hǎo|Tôi không khỏe lắm.`,
    sound: [{ title: 'Từ ba âm tiết bắt đầu bằng thanh 1', text: 'Đọc đều ba âm và giữ đúng thanh của từng âm. Âm giữa dễ bị nuốt mất thanh nhất.',
        items: ['xīngqīyī|xing1 qi1 yi1|thứ hai', 'xīngqīrì|xing1 qi1 ri4|chủ nhật', 'chūzūchē|chu1 zu1 che1|xe taxi'], link: 'chinese_tones.html' }],
    chars: '天气雨',
    writing: [{ title: 'Bộ 女 và bộ 饣', text: '女 (nữ) gợi phụ nữ: 妈, 她, 姐, 好. 饣 (thực) gợi đồ ăn: 饭.' }]
}),
lesson({
    id: 13, hanzi: '他在学做中国菜呢', pinyin: 'Tā zài xué zuò Zhōngguó cài ne', title: 'Anh ấy đang học nấu món Trung Quốc', goal: 'Gọi điện, nói việc đang làm và rủ rê.',
    words: `
        喂|wèi|ct|a lô|wei4
        也|yě|pt|cũng
        学习|xuéxí|đgt|học
        学|xué|đgt|học
        上午|shàngwǔ|dt|buổi sáng
        睡觉|shuì jiào|đgt|ngủ
        电视|diànshì|dt|tivi
        喜欢|xǐhuan|đgt|thích
        给|gěi|gt|cho
        打电话|dǎ diànhuà|đgt|gọi điện thoại|da3 dian4 hua4
        吧|ba|trt|đi, nhé (cuối câu)`,
    dialogues: [`Gọi điện cho bạn
        A: 喂，兰兰，你 在 做 什么 呢？|wéi Lánlan nǐ zài zuò shénme ne|A lô, Lan Lan, bạn đang làm gì đấy?
        B: 我 在 学习 汉语 呢。|wǒ zài xuéxí Hànyǔ ne|Mình đang học tiếng Trung.
        A: 阿南 也 在 学习 吗？|Ānán yě zài xuéxí ma|A Nam cũng đang học à?
        B: 没有，他 在 睡觉 呢。|méiyǒu tā zài shuìjiào ne|Không, cậu ấy đang ngủ.`,
    `Rủ đi mua sách
        A: 你 喜欢 看 电视 吗？|nǐ xǐhuan kàn diànshì ma|Bạn thích xem tivi không?
        B: 不 喜欢，我 喜欢 看 书。|bù xǐhuan wǒ xǐhuan kàn shū|Không thích, mình thích đọc sách.
        A: 我 也 喜欢 看 书。|wǒ yě xǐhuan kàn shū|Mình cũng thích đọc sách.
        B: 明天 上午 我们 去 买 书 吧！|míngtiān shàngwǔ wǒmen qù mǎi shū ba|Sáng mai chúng mình đi mua sách đi!`,
    `Tìm cô Vương qua điện thoại
        A: 我 现在 给 王 老师 打电话。|wǒ xiànzài gěi Wáng lǎoshī dǎdiànhuà|Bây giờ mình gọi điện cho cô Vương.
        B: 她 在 吃饭 呢，你 下午 打 吧。|tā zài chīfàn ne nǐ xiàwǔ dǎ ba|Cô ấy đang ăn cơm, chiều bạn hãy gọi.
        A: 好，谢谢 你！|hǎo xièxie nǐ|Được, cảm ơn bạn!`],
    grammar: [
        { topic: 'tu', title: 'A lô với 喂', formula: '喂，…', text: 'Dùng khi mở đầu cuộc gọi. Sách ghi thanh 4 wèi, còn khi nghe máy người ta hay đọc thanh 2, wéi.',
            examples: `喂，你 好！|wéi nǐ hǎo|A lô, xin chào!` },
        { topic: 'cau', title: 'Đang làm gì', formula: '在 + động từ (+ 呢)', text: '在 trước động từ nghĩa là “đang”. Có thể thêm 呢 ở cuối câu. Phủ định dùng 没(在) và bỏ 呢.',
            examples: `妈妈 在 做 菜 呢。|māma zài zuò cài ne|Mẹ đang nấu ăn.
                他 没 在 看 电视。|tā méi zài kàn diànshì|Anh ấy không xem tivi.` },
        { topic: 'so', title: 'Đọc số điện thoại', formula: 'đọc từng chữ số', text: 'Đọc rời từng số như tiếng Việt. Số 1 đọc là yāo để khỏi nhầm với 7 (qī). Số 0 đọc là líng.',
            examples: `六 八 二 零 三 五|liù bā èr líng sān wǔ|68 20 35
                一 三 八|yāo sān bā|138 (đầu số di động)|yao1 san1 ba1` },
        { topic: 'tro', title: 'Rủ, khuyên với 吧', formula: 'câu + 吧', text: '吧 làm câu đề nghị nhẹ nhàng hơn, như “đi”, “nhé” của tiếng Việt.',
            examples: `我们 吃饭 吧。|wǒmen chīfàn ba|Chúng mình ăn cơm đi.
                你 坐 这儿 吧。|nǐ zuò zhèr ba|Bạn ngồi đây đi.` }
    ],
    order: `你 在 做 什么 呢|nǐ zài zuò shénme ne|Bạn đang làm gì đấy?
        我 也 喜欢 看 书|wǒ yě xǐhuan kàn shū|Tôi cũng thích đọc sách.
        我们 去 看 电影 吧|wǒmen qù kàn diànyǐng ba|Chúng mình đi xem phim đi.
        我 给 妈妈 打电话|wǒ gěi māma dǎdiànhuà|Tôi gọi điện cho mẹ.`,
    sound: [{ title: 'Từ ba âm tiết bắt đầu bằng thanh 2', text: 'Âm đầu đi lên, hai âm sau giữ đúng thanh. Tập đọc chậm rồi mới nhanh dần.',
        items: ['yóujú|you2 ju2|bưu điện', 'huí Běijīng|hui2 bei3 jing1|về Bắc Kinh', 'lái Zhōngguó|lai2 zhong1 guo2|đến Trung Quốc'], link: 'chinese_tones.html' }],
    chars: '日目习',
    writing: [{ title: 'Bộ 日 và bộ 目', text: '日 (nhật) gợi mặt trời, thời gian: 明, 昨, 时. 目 (mục) có hai vạch bên trong, gợi mắt: 睡, 看.' }]
}),
lesson({
    id: 14, hanzi: '她买了不少衣服', pinyin: 'Tā mǎile bùshǎo yīfu', title: 'Cô ấy đã mua nhiều quần áo', goal: 'Kể việc đã làm.',
    words: `
        东西|dōngxi|dt|đồ, đồ đạc
        一点儿|yìdiǎnr|cụm|một ít, một chút
        苹果|píngguǒ|dt|táo
        看见|kànjiàn|đgt|nhìn thấy
        先生|xiānsheng|dt|ông, ngài
        开|kāi|đgt|lái (xe); mở
        车|chē|dt|xe
        回来|huílai|đgt|trở về, quay lại
        分钟|fēnzhōng|dt|phút (khoảng thời gian)
        后|hòu|dt|sau
        衣服|yīfu|dt|quần áo
        漂亮|piàoliang|tt|đẹp
        啊|a|trt|à, đấy (cuối câu)
        少|shǎo|tt|ít
        不少|bùshǎo|tt|không ít, nhiều|bu4 shao3
        这些|zhèxiē|đt|những cái này
        都|dōu|pt|đều`,
    dialogues: [`Đi cửa hàng về
        A: 你 上午 去 哪儿 了？|nǐ shàngwǔ qù nǎr le|Buổi sáng bạn đi đâu thế?
        B: 我 去 商店 了，买 了 不少 水果。|wǒ qù shāngdiàn le mǎi le bùshǎo shuǐguǒ|Mình đi cửa hàng, mua nhiều trái cây lắm.
        A: 你 买 苹果 了 吗？|nǐ mǎi píngguǒ le ma|Bạn có mua táo không?
        B: 没 买，我 不 爱 吃 苹果。|méi mǎi wǒ bú ài chī píngguǒ|Không mua, mình không thích ăn táo.`,
    `Tìm ông Vương
        A: 你 看见 王 先生 了 吗？|nǐ kànjiàn Wáng xiānsheng le ma|Bạn có thấy ông Vương không?
        B: 没 看见，他 去 医院 了。|méi kànjiàn tā qù yīyuàn le|Không thấy, ông ấy đi bệnh viện rồi.
        A: 他 什么 时候 回来？|tā shénme shíhou huílai|Khi nào ông ấy về?
        B: 二十 分钟 后 回来。|èrshí fēnzhōng hòu huílai|20 phút nữa về.`,
    `Khen quần áo
        A: 这些 衣服 都 很 漂亮 啊！|zhèxiē yīfu dōu hěn piàoliang a|Những bộ này đều đẹp quá!
        B: 是 啊，都 是 我 妈妈 的。|shì a dōu shì wǒ māma de|Đúng vậy, đều là của mẹ mình.
        A: 你 买 了 什么？|nǐ mǎi le shénme|Còn bạn mua gì?
        B: 我 没 买 衣服，买 了 一点儿 茶。|wǒ méi mǎi yīfu mǎi le yìdiǎnr chá|Mình không mua quần áo, mua một ít trà.`],
    grammar: [
        { topic: 'tro', title: '了 chỉ việc đã xảy ra', formula: 'động từ + 了 + (số lượng) + tân ngữ', text: '了 đứng cuối câu, hoặc ngay sau động từ khi tân ngữ có số lượng hay mô tả đi kèm. Phủ định dùng 没 + động từ và bỏ 了.',
            examples: `他 去 学校 了。|tā qù xuéxiào le|Anh ấy đi học rồi.
                我 买 了 一 本 书。|wǒ mǎi le yì běn shū|Tôi đã mua một quyển sách.
                我 没 去 商店。|wǒ méi qù shāngdiàn|Tôi không đi cửa hàng.` },
        { topic: 'gio', title: 'Sau một mốc với 后', formula: 'thời gian + 后', text: '后 đứng sau mốc hoặc khoảng thời gian: “sau 5 giờ” là 五点后, “10 phút nữa” là 十分钟后.',
            examples: `三十 分钟 后 回来|sānshí fēnzhōng hòu huílai|30 phút nữa quay lại
                五 点 后|wǔ diǎn hòu|sau 5 giờ` },
        { topic: 'tro', title: 'Thêm cảm xúc với 啊', formula: 'câu + 啊', text: '啊 làm câu khen, câu đồng ý nghe tự nhiên và có cảm xúc hơn. Âm a có thể biến theo âm đứng trước, ví dụ sau n nghe như na.',
            examples: `是 啊！|shì a|Đúng vậy!
                你 的 衣服 很 漂亮 啊！|nǐ de yīfu hěn piàoliang a|Quần áo của bạn đẹp quá!` },
        { topic: 'tu', title: '“Đều” với 都', formula: 'những thứ được nhắc đến + 都 + động từ / tính từ', text: '都 tổng kết mọi thứ đứng trước nó, nên chủ ngữ số nhiều phải nêu trước 都.',
            examples: `我们 都 是 学生。|wǒmen dōu shì xuésheng|Chúng tôi đều là học sinh.
                他们 都 喜欢 喝 茶。|tāmen dōu xǐhuan hē chá|Họ đều thích uống trà.` }
    ],
    order: `我 买 了 一 本 书|wǒ mǎi le yì běn shū|Tôi đã mua một quyển sách.
        这些 衣服 都 很 漂亮|zhèxiē yīfu dōu hěn piàoliang|Những bộ quần áo này đều đẹp.
        他 没 看见 王 先生|tā méi kànjiàn Wáng xiānsheng|Anh ấy không nhìn thấy ông Vương.
        我们 都 喜欢 吃 苹果|wǒmen dōu xǐhuan chī píngguǒ|Chúng tôi đều thích ăn táo.`,
    sound: [{ title: 'Từ ba âm tiết bắt đầu bằng thanh 3', text: 'Thanh 3 đầu từ đọc thấp. Nếu âm sau cũng là thanh 3 thì nhớ đổi âm trước thành thanh 2.',
        items: ['Běijīng rén|bei3 jing1 ren2|người Bắc Kinh', 'xiǎo píngguǒ|xiao3 ping2 guo3|quả táo nhỏ', 'hěn piàoliang|很 漂亮|rất đẹp'], link: 'chinese_tones.html' }],
    chars: '开车回',
    writing: [{ title: 'Bộ 月 và bộ 扌', text: '月 đứng cạnh hoặc dưới một chữ thường là bộ nhục, gợi cơ thể: 脑, 能. 扌 (thủ) gợi hành động của tay: 打.' }]
}),
lesson({
    id: 15, hanzi: '我是坐飞机来的', pinyin: 'Wǒ shì zuò fēijī lái de', title: 'Tôi đi máy bay đến', goal: 'Kể chi tiết một việc đã xảy ra: khi nào, ở đâu, bằng gì.',
    words: `
        认识|rènshi|đgt|quen, biết
        年|nián|dt|năm
        大学|dàxué|dt|đại học
        饭店|fàndiàn|dt|khách sạn, nhà hàng
        出租车|chūzūchē|dt|xe taxi|chu1 zu1 che1
        一起|yìqǐ|pt|cùng nhau
        高兴|gāoxìng|tt|vui
        听|tīng|đgt|nghe
        飞机|fēijī|dt|máy bay`,
    dialogues: [`Quen nhau thế nào
        A: 你们 是 在 哪儿 认识 的？|nǐmen shì zài nǎr rènshi de|Các bạn quen nhau ở đâu?
        B: 我们 是 在 大学 认识 的。|wǒmen shì zài dàxué rènshi de|Chúng mình quen nhau ở đại học.
        A: 是 哪 年 认识 的？|shì nǎ nián rènshi de|Quen năm nào?
        B: 二零二四 年。|èrlíng’èrsì nián|Năm 2024.`,
    `Đến khách sạn
        A: 你 是 怎么 来 饭店 的？|nǐ shì zěnme lái fàndiàn de|Bạn đến khách sạn bằng gì?
        B: 我 是 坐 出租车 来 的。你 呢？|wǒ shì zuò chūzūchē lái de nǐ ne|Mình đi taxi đến. Còn bạn?
        A: 我 和 朋友 一起 开 车 来 的。|wǒ hé péngyou yìqǐ kāi chē lái de|Mình cùng bạn lái xe đến.`,
    `Lần đầu gặp mặt
        A: 王 先生，认识 您 很 高兴！|Wáng xiānsheng rènshi nín hěn gāoxìng|Ông Vương, rất vui được quen ông!
        B: 认识 你 我 也 很 高兴！你 是 昨天 来 的 吗？|rènshi nǐ wǒ yě hěn gāoxìng nǐ shì zuótiān lái de ma|Tôi cũng rất vui được quen bạn! Bạn đến hôm qua à?
        A: 是 的，我 是 坐 飞机 来 的。|shì de wǒ shì zuò fēijī lái de|Vâng, tôi đi máy bay đến.`],
    grammar: [
        { topic: 'cau', title: 'Nhấn mạnh với 是……的', formula: '是 + khi nào / ở đâu / bằng gì + động từ + 的', text: 'Dùng khi cả hai đã biết việc đó xảy ra, chỉ muốn nói rõ thời gian, nơi chốn hoặc cách thức. Có thể bỏ 是 trong câu khẳng định và câu hỏi, nhưng câu phủ định phải giữ 不是.',
            examples: `我 是 昨天 来 的。|wǒ shì zuótiān lái de|Tôi đến hôm qua.
                这 是 在 北京 买 的。|zhè shì zài Běijīng mǎi de|Cái này mua ở Bắc Kinh.
                我 不 是 坐 飞机 来 的。|wǒ bú shì zuò fēijī lái de|Tôi không đi máy bay đến.` },
        { topic: 'gio', title: 'Năm, tháng, ngày, thứ', formula: 'năm 年 + tháng 月 + ngày 号 + 星期', text: 'Năm đọc rời từng chữ số rồi thêm 年. Tháng và ngày đọc cả số.',
            examples: `二零二六 年 八 月 八 号|èrlíng’èrliù nián bā yuè bā hào|ngày 8 tháng 8 năm 2026` },
        { topic: 'tu', title: 'Cùng nhau với 一起', formula: 'A + 和 + B + 一起 + động từ', text: '一起 đứng trước động từ, thường đi với 和.',
            examples: `我 和 妈妈 一起 做 菜。|wǒ hé māma yìqǐ zuò cài|Tôi nấu ăn cùng mẹ.` }
    ],
    order: `我 是 坐 飞机 来 的|wǒ shì zuò fēijī lái de|Tôi đi máy bay đến.
        你 是 怎么 来 的|nǐ shì zěnme lái de|Bạn đến bằng gì?
        我们 是 在 大学 认识 的|wǒmen shì zài dàxué rènshi de|Chúng tôi quen nhau ở đại học.
        认识 你 很 高兴|rènshi nǐ hěn gāoxìng|Rất vui được quen bạn. // 很 高兴 认识 你`,
    sound: [{ title: 'Từ ba âm tiết bắt đầu bằng thanh 4', text: 'Âm đầu rơi nhanh, rồi lấy lại độ cao cho âm sau. Luyện chậm để không kéo cả từ xuống thấp.',
        items: ['dàxuéshēng|da4 xue2 sheng1|sinh viên', 'kàn diànyǐng|kan4 dian4 ying3|xem phim', 'zuò fēijī|zuo4 fei1 ji1|đi máy bay'], link: 'chinese_tones.html' }],
    chars: '年出飞',
    writing: [{ title: 'Bộ 艹 và bộ 宀', text: '艹 (thảo) gợi cây cỏ: 茶, 菜, 苹. 宀 (miên) là mái nhà: 家, 字, 客.' }]
})
];

/** Every word once, with the lesson it comes from. */
export const WORDS = LESSONS.flatMap(l => l.words.map(w => ({ ...w, lesson: l.id })));
