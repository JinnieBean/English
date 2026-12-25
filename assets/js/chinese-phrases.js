/* Phrases for chinese_greetings.html: hanzi|pinyin as spoken|Vietnamese|clips
 *
 * clips is what playWord gets: "ni2 hao3" joins syllables, hanzi such as
 * "对不起" are recorded words. A phrase keeps to one kind, since they are two
 * different speakers, and one with a neutral tone (吗, 什么, 名字…) uses words. */
const parse = (raw) => raw.trim().split('\n').map(line => {
    const [hanzi, pinyin, meaning, clips] = line.split('|');
    return { hanzi, pinyin, meaning, clips: parseClips(clips) };
});

export const parseClips = (text) => text.split(' ')
    .map(s => (/\d$/.test(s) ? [s.slice(0, -1), Number(s.slice(-1))] : [s]));

export const GREETINGS = parse(`
你好|ní hǎo|Xin chào|ni2 hao3
您好|nín hǎo|Xin chào (kính trọng)|nin2 hao3
大家好|dàjiā hǎo|Chào mọi người|da4 jia1 hao3
早|zǎo|Chào buổi sáng|早
晚上好|wǎnshang hǎo|Chào buổi tối|晚上 好
欢迎|huānyíng|Chào mừng|欢迎
好久不见|háo jiǔ bú jiàn|Lâu rồi không gặp|hao2 jiu3 bu2 jian4
再见|zàijiàn|Tạm biệt|再见
明天见|míngtiān jiàn|Mai gặp lại|明天 见
晚安|wǎn'ān|Chúc ngủ ngon|wan3 an1
谢谢|xièxie|Cảm ơn|谢谢
不用谢|bú yòng xiè|Không có gì|bu2 yong4 xie4
对不起|duìbuqǐ|Xin lỗi (vì làm sai)|对不起
没关系|méi guānxi|Không sao đâu|没关系
不好意思|bù hǎoyìsi|Ngại quá, xin lỗi|不好意思
请问|qǐngwèn|Cho tôi hỏi|请问
`);

export const ABOUT = parse(`
你叫什么名字？|nǐ jiào shénme míngzi|Bạn tên là gì?|你 叫 什么 名字
您贵姓？|nín guìxìng|Quý danh của ông/bà là gì?|您 贵姓
我叫王明。|wǒ jiào Wáng Míng|Tôi tên là Vương Minh.|wo3 jiao4 wang2 ming2
我姓阮。|wǒ xìng Ruǎn|Tôi họ Nguyễn.|wo3 xing4 ruan3
你是哪国人？|nǐ shì nǎ guó rén|Bạn là người nước nào?|ni3 shi4 na3 guo2 ren2
我是越南人。|wǒ shì Yuènán rén|Tôi là người Việt Nam.|wo3 shi4 yue4 nan2 ren2
我不是中国人。|wǒ bú shì Zhōngguó rén|Tôi không phải người Trung Quốc.|wo3 bu2 shi4 zhong1 guo2 ren2
你多大？|nǐ duō dà|Bạn bao nhiêu tuổi?|ni3 duo1 da4
我二十五岁。|wǒ èrshíwǔ suì|Tôi 25 tuổi.|wo3 er4 shi2 wu3 sui4
你做什么工作？|nǐ zuò shénme gōngzuò|Bạn làm nghề gì?|你 做 什么 工作
我是学生。|wǒ shì xuésheng|Tôi là học sinh, sinh viên.|我 是 学生
你是老师吗？|nǐ shì lǎoshī ma|Bạn là giáo viên à?|你 是 老师 吗
你会说汉语吗？|nǐ huì shuō Hànyǔ ma|Bạn biết nói tiếng Trung không?|你 会 说 汉语 吗
我会说一点儿汉语。|wǒ huì shuō yìdiǎnr Hànyǔ|Tôi biết nói một chút tiếng Trung.|我 会 说 一点儿 汉语
很高兴认识你。|hěn gāoxìng rènshi nǐ|Rất vui được quen bạn.|很 高兴 认识 你
你最近怎么样？|nǐ zuìjìn zěnmeyàng|Dạo này bạn thế nào?|你 最近 怎么样
我很好。|wǒ hén hǎo|Tôi khoẻ.|wo3 hen2 hao3
你呢？|nǐ ne|Còn bạn?|你 呢
`);

/** country names and jobs */
export const COUNTRIES = parse(`
越南|Yuènán|Việt Nam|yue4 nan2
中国|Zhōngguó|Trung Quốc|zhong1 guo2
美国|Měiguó|Mỹ|mei3 guo2
英国|Yīngguó|Anh|ying1 guo2
法国|Fǎguó|Pháp|fa3 guo2
日本|Rìběn|Nhật Bản|ri4 ben3
韩国|Hánguó|Hàn Quốc|han2 guo2
泰国|Tàiguó|Thái Lan|tai4 guo2
`);
export const JOBS = parse(`
学生|xuésheng|học sinh, sinh viên|学生
老师|lǎoshī|giáo viên|老师
医生|yīshēng|bác sĩ|医生
护士|hùshi|y tá|护士
工程师|gōngchéngshī|kỹ sư|工程师
律师|lǜshī|luật sư|律师
司机|sījī|tài xế|司机
服务员|fúwùyuán|nhân viên phục vụ|服务员
会计|kuàijì|kế toán|会计
工人|gōngrén|công nhân|工人
农民|nóngmín|nông dân|农民
经理|jīnglǐ|quản lý|经理
`);

/** Vietnamese surname|hanzi|syllable and tone */
export const SURNAMES = `
Nguyễn|阮|ruan3
Trần|陈|chen2
Lê|黎|li2
Phạm|范|fan4
Hoàng, Huỳnh|黄|huang2
Vũ, Võ|武|wu3
Phan|潘|pan1
Bùi|裴|pei2
Đặng|邓|deng4
Đỗ|杜|du4
Hồ|胡|hu2
Ngô|吴|wu2
Dương|杨|yang2
Lý|李|li3
`.trim().split('\n').map(line => {
    const [name, hanzi, clip] = line.split('|');
    return { name, hanzi, clip };
});

/** What someone says, and a fitting answer. Pairs sharing a topic are never
 *  offered against each other, since both answers could pass. */
export const REPLIES = [
    ['name', '你叫什么名字？', '我叫王明。'],
    ['name', '您贵姓？', '我姓阮。'],
    ['country', '你是哪国人？', '我是越南人。'],
    ['age', '你多大？', '我二十五岁。'],
    ['job', '你做什么工作？', '我是学生。'],
    ['thanks', '谢谢', '不用谢'],
    ['sorry', '对不起', '没关系'],
    ['health', '你最近怎么样？', '我很好。'],
    ['language', '你会说汉语吗？', '我会说一点儿汉语。'],
    ['bye', '再见', '明天见']
].map(([topic, said, answer]) => {
    const find = (hanzi) => [...GREETINGS, ...ABOUT].find(p => p.hanzi === hanzi);
    return { topic, said: find(said), answer: find(answer) };
});
