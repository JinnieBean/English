/* Pinyin syllable decks for chinese_pinyin.html.
 *
 * One line per syllable: syllable|tone 1|tone 2|tone 3|tone 4
 * Each tone cell is "<hanzi> <Vietnamese meaning>", or "-" when no common
 * character has that reading. v stands for ü.
 *
 * Audio: davinfifield/mp3-chinese-pinyin-sound (Unlicense), with gaps filled
 * from Audio-CMN (CC BY-SA 4.0, 2015), Chen Wang, Hugo Pierre Lopez.
 */

/* Single place that decides where syllable audio comes from. Both sources are
   pinned to a commit so files never change underneath us. */
const MAIN_AUDIO = 'https://cdn.jsdelivr.net/gh/davinfifield/mp3-chinese-pinyin-sound@aa25ecce7b7fb02757b2c2b8e3c01aa975812edc/mp3/';
const FALLBACK_AUDIO = 'https://cdn.jsdelivr.net/gh/hugolpz/audio-cmn@3b48e380c5eb5d23c1d3d815d52c182a812c81c8/64k/syllabs/cmn-';

/* Whole words read by one speaker, used where joining syllables would lose a
   neutral tone: Audio-CMN (CC BY-SA 4.0, 2015), Yue Tan, Nicolas Vion, Hugo Pierre Lopez. */
const WORD_AUDIO = FALLBACK_AUDIO.replace('syllabs', 'hsk');
export const wordAudioUrl = (hanzi) => `${WORD_AUDIO}${encodeURIComponent(hanzi)}.mp3`;

const USE_FALLBACK = new Set([
    // Missing from the main source
    'biao1', 'mou3', 'dia1', 'dia2', 'dia3', 'dia4', 'diao1', 'niang1', 'nuo1', 'lin1',
    'lun1', 'kang3', 'jing2', 'xiu1', 'xin3', 'xiang2', 'zhai4', 'zhan1', 'rui1', 'zai2',
    'cuo2', 'sang3', 'o1', 'o2', 'o3', 'o4',
    // Recorded with the wrong tone there (tone 1 instead of 4)
    'ao4', 'lian4', 'shen4', 'sheng4'
]);

export const isFallbackAudio = (syllable, tone) => USE_FALLBACK.has(`${syllable}${tone}`);

export function syllableAudioUrl(syllable, tone) {
    const key = `${syllable}${tone}`;
    if (USE_FALLBACK.has(key)) return `${FALLBACK_AUDIO}${key}.mp3`;
    // The main source spells ü as "uu", except for one file
    const file = key === 'nve1' ? 'nue1' : key.replace('v', 'uu');
    return `${MAIN_AUDIO}${file}.mp3`;
}

const RAW = {
    bpmf: `
ba|八 số tám|拔 nhổ|把 cầm, nắm|爸 bố
bo|波 sóng|伯 bác|跛 què|-
bai|掰 bẻ|白 trắng|百 trăm|败 thua
bei|杯 cốc, ly|-|北 phía bắc|被 bị, được
bao|包 túi, bao|薄 mỏng|宝 báu vật|抱 ôm
ban|班 lớp|-|板 tấm ván|半 một nửa
ben|奔 chạy|-|本 quyển|笨 ngốc
bang|帮 giúp|-|绑 buộc, trói|棒 giỏi; cây gậy
beng|崩 sụp đổ|甭 không cần|-|蹦 nhảy
bi|逼 ép buộc|鼻 mũi|笔 bút|必 nhất định
biao|标 dấu, nhãn|-|表 đồng hồ; bảng|-
bie|憋 nín, nhịn|别 đừng|瘪 lép, xẹp|-
bian|边 bên, cạnh|-|扁 dẹt|变 thay đổi
bin|宾 khách|-|-|鬓 tóc mai
bing|冰 băng, đá|-|饼 bánh|病 bệnh
bu|-|-|补 vá, bổ sung|不 không
pa|趴 nằm sấp|爬 leo, bò|-|怕 sợ
po|坡 dốc|婆 bà|-|破 rách, vỡ
pai|拍 vỗ, chụp|排 hàng|-|派 cử đi
pei|-|陪 đi cùng|-|配 phối hợp
pao|抛 ném|袍 áo choàng|跑 chạy|泡 ngâm; bong bóng
pou|剖 mổ, bổ|-|-|-
pan|攀 leo trèo|盘 đĩa, mâm|-|盼 mong đợi
pen|喷 phun|盆 chậu|-|-
pang|乓 (trong 乒乓) bóng bàn|旁 bên cạnh|-|胖 béo
peng|砰 đùng, rầm|朋 bạn|捧 bưng, nâng|碰 chạm, va
pi|批 phê duyệt; lô|皮 da|匹 con (ngựa)|譬 ví dụ, ví như
piao|飘 bay phấp phới|瓢 cái gáo|漂 tẩy trắng|票 vé
pie|瞥 liếc nhìn|-|撇 nét phẩy|-
pian|偏 lệch|便 (trong 便宜) rẻ|-|片 miếng, tấm
pin|拼 ghép|贫 nghèo|品 sản phẩm|聘 mời làm việc
ping|乒 (trong 乒乓) bóng bàn|平 bằng phẳng|-|-
pu|扑 bổ nhào|葡 (trong 葡萄) nho|普 phổ biến|铺 cửa hàng
ma|妈 mẹ|麻 cây gai; tê|马 ngựa|骂 mắng
mo|摸 sờ|磨 mài|抹 bôi, lau|墨 mực
mai|-|埋 chôn|买 mua|卖 bán
mei|-|没 không có|每 mỗi|妹 em gái
mao|猫 mèo|毛 lông|铆 đinh tán|帽 mũ
mou|哞 tiếng bò kêu|谋 mưu tính|某 nào đó|-
man|-|瞒 giấu giếm|满 đầy|慢 chậm
men|闷 ngột ngạt|门 cửa|-|焖 om, hầm
mang|-|忙 bận|莽 lỗ mãng|-
meng|蒙 lừa; đoán mò|萌 nảy mầm; dễ thương|猛 mạnh mẽ|梦 giấc mơ
mi|眯 híp mắt|迷 mê; lạc|米 gạo|密 dày; bí mật
miao|喵 meo meo|苗 cây non|秒 giây|妙 tuyệt diệu
mie|咩 be be (cừu)|-|-|灭 dập tắt
miu|-|-|-|谬 sai lầm
mian|-|棉 bông|免 miễn|面 mặt; mì
min|-|民 dân|敏 nhạy bén|-
ming|-|明 sáng|酩 say khướt|命 mạng sống
mu|-|模 khuôn mẫu|母 mẹ|木 gỗ
fa|发 phát, gửi|罚 phạt|法 phép, luật|发 tóc
fo|-|佛 Phật|-|-
fei|飞 bay|肥 béo, rộng|匪 cướp|费 phí
fou|-|-|否 phủ định|-
fan|翻 lật|烦 phiền|反 ngược|饭 cơm
fen|分 phút; chia|坟 mộ|粉 bột; hồng|份 phần, suất
fang|方 vuông; phương|房 nhà, phòng|访 thăm|放 đặt, thả
feng|风 gió|缝 khâu|讽 châm biếm|凤 phượng
fu|夫 chồng|福 phúc|腐 thối rữa|父 cha
`,
    dtnl: `
da|搭 dựng, lắp|答 trả lời|打 đánh|大 to, lớn
de|-|德 đạo đức|-|-
dai|呆 ngây ra|-|逮 bắt, tóm|带 mang theo
dei|-|-|得 phải, cần|-
dao|刀 dao|-|倒 đổ, ngã|到 đến
dou|都 đều|-|抖 run rẩy|豆 đậu
dan|单 đơn|-|胆 gan; can đảm|蛋 trứng
dang|当 làm; khi|-|党 đảng|荡 đung đưa
deng|灯 đèn|-|等 đợi|凳 ghế đẩu
di|低 thấp|敌 kẻ địch|底 đáy|弟 em trai
dia|-|-|嗲 nũng nịu|-
diao|雕 chạm khắc|-|-|掉 rơi
die|爹 bố|叠 xếp chồng|-|-
diu|丢 mất|-|-|-
dian|颠 xóc; đỉnh|-|点 điểm; giờ|电 điện
ding|丁 đinh|-|顶 đỉnh|定 quyết định
dong|东 phía đông|-|懂 hiểu|动 động
du|督 giám sát|读 đọc|赌 đánh bạc|肚 bụng
duo|多 nhiều|夺 cướp|躲 trốn|舵 bánh lái
dui|堆 đống|-|-|对 đúng
duan|端 bưng; đầu mút|-|短 ngắn|段 đoạn
dun|蹲 ngồi xổm|-|盹 giấc chợp mắt|顿 bữa; ngừng
ta|他 anh ấy|-|塔 tháp|踏 giẫm
te|-|-|-|特 đặc biệt
tai|胎 thai; lốp xe|台 đài, bục|-|太 quá, lắm
tao|掏 móc ra|桃 quả đào|讨 đòi; thảo luận|套 bộ
tou|偷 ăn trộm|头 đầu|-|透 xuyên qua
tan|贪 tham|谈 nói chuyện|毯 thảm, chăn|叹 thở dài
tang|汤 canh|糖 đường, kẹo|躺 nằm|烫 bỏng, nóng
teng|-|疼 đau|-|-
ti|踢 đá|题 đề bài|体 cơ thể|替 thay thế
tiao|挑 chọn|条 sợi, con (cá)|挑 khiêu khích|跳 nhảy
tie|贴 dán|-|铁 sắt|-
tian|天 trời, ngày|甜 ngọt|舔 liếm|-
ting|听 nghe|停 dừng|挺 rất; thẳng|-
tong|通 thông|同 cùng|桶 thùng|痛 đau
tu|突 đột ngột|图 tranh, hình|土 đất|兔 thỏ
tuo|脱 cởi|驼 lạc đà|妥 ổn thỏa|拓 khai phá
tui|推 đẩy|颓 suy sụp|腿 chân|退 lùi
tuan|湍 chảy xiết|团 nhóm, đoàn|-|-
tun|吞 nuốt|屯 tích trữ|-|-
na|-|拿 cầm, lấy|哪 nào|那 kia, đó
ne|-|哪 (trong 哪吒) Na Tra|-|讷 ít nói
nai|-|-|奶 sữa|耐 chịu đựng
nei|-|-|馁 nản lòng|内 bên trong
nao|-|挠 gãi|脑 não|闹 ồn ào
nan|-|男 nam|-|难 tai nạn
nen|-|-|-|嫩 non, mềm
nang|-|囊 túi|-|-
neng|-|能 có thể|-|-
ni|妮 bé gái|泥 bùn|你 bạn|逆 ngược
niao|-|-|鸟 chim|尿 nước tiểu
nie|捏 nặn, véo|-|-|镊 cái nhíp
niu|妞 cô bé|牛 bò|扭 vặn|拗 bướng bỉnh
nian|拈 nhón, gắp|年 năm|捻 xoắn|念 đọc; nhớ
nin|-|您 ngài (kính trọng)|-|-
niang|-|娘 mẹ|-|酿 ủ, cất rượu
ning|-|宁 yên bình|拧 vặn (ốc)|泞 lầy lội
nong|-|农 nông nghiệp|-|弄 làm
nu|-|奴 nô lệ|努 cố gắng|怒 giận dữ
nuo|-|挪 di chuyển|-|诺 lời hứa
nuan|-|-|暖 ấm|-
nv|-|-|女 nữ|-
nve|-|-|-|虐 ngược đãi
la|拉 kéo|-|喇 kèn|辣 cay
le|-|-|-|乐 vui
lai|-|来 đến|-|赖 dựa vào; lười
lei|勒 siết chặt|雷 sấm|垒 xây, đắp|累 mệt
lao|捞 vớt|劳 lao động|老 già|烙 nướng áp chảo
lou|搂 vơ, gom|楼 lầu, tầng|搂 ôm|漏 rò rỉ
lan|-|蓝 xanh lam|懒 lười|烂 nát, thối
lang|-|狼 sói|朗 sáng sủa|浪 sóng
leng|-|棱 cạnh, góc|冷 lạnh|愣 sững sờ
li|哩 (trong 哩哩啦啦) lác đác|梨 quả lê|里 trong|力 sức lực
lia|-|-|俩 hai (người)|-
liao|撩 vén lên|聊 trò chuyện|了 kết thúc; hiểu rõ|料 nguyên liệu
lie|咧 (trong 大大咧咧) xuề xòa|-|咧 nhếch miệng|列 hàng, liệt kê
liu|溜 trượt; lẻn đi|流 chảy|柳 cây liễu|六 số sáu
lian|-|连 nối liền|脸 mặt|练 luyện tập
lin|拎 xách|林 rừng|凛 lạnh buốt|吝 keo kiệt
liang|-|凉 mát|两 hai|亮 sáng
ling|-|零 số không|领 dẫn; cổ áo|另 khác
long|-|龙 rồng|拢 gom lại|弄 ngõ hẻm
lu|噜 (trong 呼噜) tiếng ngáy|炉 lò|鲁 thô lỗ|路 đường
luo|啰 (trong 啰嗦) lải nhải|锣 cái chiêng|裸 trần trụi|落 rơi
luan|-|鸾 chim loan|卵 trứng|乱 lộn xộn
lun|抡 vung|轮 bánh xe|-|论 bàn luận
lv|-|驴 con lừa|旅 du lịch|绿 xanh lá
lve|-|-|-|略 sơ lược
`,
    gkh: `
ga|咖 (trong 咖喱) cà ri|-|-|尬 (trong 尴尬) ngượng
ge|歌 bài hát|格 ô vuông|葛 họ Cát|个 cái, chiếc
gai|该 nên|-|改 sửa đổi|盖 đậy, nắp
gei|-|-|给 cho|-
gao|高 cao|-|搞 làm|告 báo cho
gou|沟 rãnh, mương|-|狗 chó|够 đủ
gan|干 khô|-|敢 dám|干 làm
gen|跟 theo, với|-|-|-
gang|刚 vừa mới|-|港 cảng|杠 thanh, xà
geng|耕 cày cấy|-|梗 cuống, cọng|更 càng, hơn
gong|工 công việc|-|巩 củng cố|共 cùng, chung
gu|姑 cô|-|古 cổ|故 cũ; cố ý
gua|瓜 dưa|-|寡 ít; góa|挂 treo
guo|锅 nồi|国 nước|果 quả|过 qua
guai|乖 ngoan|-|拐 rẽ|怪 lạ
gui|龟 rùa|-|鬼 ma|贵 đắt
guan|关 đóng, tắt|-|管 ống; quản|惯 quen
gun|-|-|滚 lăn|棍 gậy
guang|光 ánh sáng|-|广 rộng|逛 dạo chơi
ka|咖 (trong 咖啡) cà phê|-|卡 thẻ|-
ke|科 môn, khoa|咳 ho|可 có thể|课 bài học
kai|开 mở|-|凯 khải hoàn|-
kao|-|-|考 thi|靠 dựa vào
kou|抠 cạy, moi|-|口 miệng|扣 cài, khấu trừ
kan|刊 tạp chí|-|砍 chặt|看 nhìn, xem
ken|-|-|肯 bằng lòng|-
kang|康 khỏe mạnh|扛 vác|-|抗 chống lại
keng|坑 hố|-|-|-
kong|空 trống rỗng|-|孔 lỗ|控 điều khiển
ku|哭 khóc|-|苦 đắng|裤 quần
kua|夸 khen|-|垮 sụp đổ|跨 bước qua
kuo|-|-|-|扩 mở rộng
kuai|-|-|-|快 nhanh
kui|亏 lỗ, thiệt|葵 hoa hướng dương|-|愧 hổ thẹn
kuan|宽 rộng|-|款 khoản tiền; kiểu|-
kun|昆 (trong 昆虫) côn trùng|-|捆 bó, trói|困 buồn ngủ
kuang|筐 cái sọt|狂 điên cuồng|-|矿 mỏ
ha|哈 ha ha|-|-|-
he|喝 uống|河 sông|-|贺 chúc mừng
hai|嗨 này, ê|孩 trẻ em|海 biển|害 hại
hei|黑 đen|-|-|-
hao|蒿 cây ngải|毫 mảy may|好 tốt|号 số; ngày
hou|-|猴 khỉ|吼 gầm|后 sau
han|憨 thật thà|寒 lạnh|喊 hét|汗 mồ hôi
hen|-|痕 vết|很 rất|恨 hận
hang|夯 đầm, nện|航 hàng không|-|-
heng|哼 hừ; ngân nga|横 ngang|-|横 ngang ngược
hong|轰 nổ ầm|红 đỏ|哄 dỗ dành|哄 làm ầm ĩ
hu|呼 thở ra; gọi|湖 hồ|虎 hổ|户 hộ
hua|花 hoa|滑 trơn, trượt|-|画 vẽ
huo|豁 sứt, nứt|活 sống|火 lửa|货 hàng hóa
huai|-|怀 ngực, lòng|-|坏 hỏng, xấu
hui|灰 xám; tro|回 về|毁 phá hủy|会 biết; họp
huan|欢 vui|环 vòng|缓 chậm rãi|换 đổi
hun|昏 bất tỉnh|魂 linh hồn|-|混 trộn lẫn
huang|慌 hoảng hốt|黄 vàng|谎 lời nói dối|晃 lắc lư
`,
    jqx: `
ji|鸡 gà|急 gấp|几 mấy|记 nhớ, ghi
jia|家 nhà|夹 (trong 夹克) áo khoác|假 giả|价 giá
jiao|教 dạy|嚼 nhai|脚 bàn chân|叫 gọi
jie|街 phố|节 lễ, tiết|姐 chị|借 mượn
jiu|纠 sửa sai|-|九 số chín|旧 cũ
jian|尖 nhọn|-|剪 cắt|见 gặp, thấy
jin|金 vàng|-|紧 chặt|进 vào
jiang|江 sông lớn|-|讲 nói, giảng|酱 tương, sốt
jing|京 kinh đô|-|井 giếng|静 yên tĩnh
jiong|-|-|窘 lúng túng|-
ju|居 cư trú|局 cục, ván|举 giơ lên|句 câu
jue|撅 chu, vểnh|决 quyết định|-|倔 cộc cằn
juan|捐 quyên góp|-|卷 cuộn|倦 mệt mỏi
jun|军 quân đội|-|-|俊 tuấn tú
qi|七 số bảy|骑 cưỡi, đi xe|起 dậy|气 khí; giận
qia|掐 véo, bấm|-|卡 kẹt|恰 vừa đúng
qiao|敲 gõ|桥 cầu|巧 khéo; trùng hợp|翘 vểnh lên
qie|切 cắt, thái|茄 cà tím|且 mà còn|窃 trộm
qiu|秋 mùa thu|球 bóng|-|-
qian|千 nghìn|钱 tiền|浅 nông, nhạt|欠 nợ
qin|亲 thân; hôn|琴 đàn|寝 ngủ|沁 thấm
qiang|枪 súng|墙 tường|抢 cướp|呛 sặc, cay nồng
qing|青 xanh|晴 trời nắng|请 mời|庆 ăn mừng
qiong|-|穷 nghèo|-|-
qu|区 khu|渠 kênh, mương|取 lấy|去 đi
que|缺 thiếu|瘸 què|-|却 nhưng lại
quan|圈 vòng tròn|全 toàn bộ|犬 chó|劝 khuyên
qun|-|裙 váy|-|-
xi|西 phía tây|习 luyện tập|洗 rửa|细 nhỏ, mảnh
xia|虾 tôm|霞 ráng mây|-|下 dưới; xuống
xiao|消 tiêu tan|淆 lẫn lộn|小 nhỏ|笑 cười
xie|些 một ít|鞋 giày|写 viết|谢 cảm ơn
xiu|修 sửa chữa|-|朽 mục nát|袖 tay áo
xian|先 trước|咸 mặn|险 nguy hiểm|线 sợi chỉ, tuyến
xin|心 tim|-|-|信 thư; tin
xiang|香 thơm|详 chi tiết|想 nghĩ, muốn|向 hướng về
xing|星 sao|行 được; đi|醒 tỉnh dậy|姓 họ
xiong|兄 anh trai|熊 gấu|-|-
xu|需 cần|徐 từ từ|许 cho phép|续 tiếp tục
xue|靴 giày ống|学 học|雪 tuyết|血 máu
xuan|宣 tuyên bố|旋 xoay|选 chọn|炫 khoe
xun|熏 hun khói|寻 tìm|-|训 huấn luyện
`,
    zhchshr: `
zhi|只 con (vật)|直 thẳng|纸 giấy|治 chữa trị
zha|扎 châm, đâm|炸 chiên, rán|眨 chớp mắt|炸 nổ
zhe|遮 che|折 gấp, bẻ|者 người (hậu tố)|这 này, đây
zhai|摘 hái|宅 nhà ở|窄 hẹp|债 nợ
zhao|招 vẫy, tuyển|着 cháy; trúng|找 tìm|照 chiếu; chụp
zhou|周 tuần|轴 trục|肘 khuỷu tay|皱 nhăn
zhan|粘 dính|-|展 triển khai|站 đứng; trạm
zhen|真 thật|-|枕 gối|镇 thị trấn
zhang|张 tờ, tấm|-|长 lớn lên|账 sổ sách
zheng|蒸 hấp|-|整 chỉnh tề|正 đúng, chính
zhong|中 giữa|-|种 loại; hạt|重 nặng
zhu|猪 lợn|竹 tre|煮 nấu, luộc|住 ở
zhua|抓 bắt, nắm|-|爪 móng vuốt|-
zhuo|桌 bàn|浊 đục|-|-
zhuai|-|-|-|拽 kéo, lôi
zhui|追 đuổi theo|-|-|坠 rơi xuống
zhuan|专 chuyên|-|转 rẽ; chuyển|赚 kiếm tiền
zhun|谆 ân cần|-|准 chuẩn|-
zhuang|装 đựng; lắp|-|-|撞 đâm, va
chi|吃 ăn|迟 muộn|尺 thước|翅 cánh
cha|插 cắm|茶 trà|-|差 kém
che|车 xe|-|扯 kéo, xé|撤 rút lui
chai|拆 tháo, dỡ|柴 củi|-|-
chao|超 vượt|潮 thủy triều|吵 ồn ào|-
chou|抽 rút, hút|愁 lo buồn|丑 xấu|臭 thối
chan|掺 pha trộn|馋 thèm ăn|产 sản xuất|颤 run rẩy
chen|抻 kéo giãn|沉 chìm; nặng|-|趁 nhân lúc
chang|昌 hưng thịnh|长 dài|厂 nhà máy|唱 hát
cheng|撑 chống, đỡ|城 thành phố|逞 thể hiện|秤 cái cân
chong|冲 xông; xối|虫 sâu bọ|宠 cưng chiều|冲 hướng về; nồng
chu|出 ra|除 trừ|楚 (trong 清楚) rõ ràng|处 nơi, chỗ
chuo|戳 chọc|-|-|绰 (trong 绰号) biệt danh
chuai|揣 cất trong áo|-|揣 suy đoán|踹 đạp
chui|吹 thổi|锤 búa|-|-
chuan|穿 mặc|船 thuyền|喘 thở dốc|串 xiên, chuỗi
chun|春 mùa xuân|纯 thuần khiết|蠢 ngu xuẩn|-
chuang|窗 cửa sổ|床 giường|闯 xông vào|创 sáng tạo
shi|诗 thơ|十 số mười|使 khiến, dùng|是 là
sha|沙 cát|啥 cái gì|傻 ngốc|厦 tòa nhà lớn
she|奢 xa xỉ|蛇 rắn|舍 từ bỏ|射 bắn
shai|筛 sàng, lọc|-|色 (trong 色子) xúc xắc|晒 phơi nắng
shei|-|谁 ai|-|-
shao|烧 đốt; sốt|勺 thìa, muôi|少 ít|哨 cái còi
shou|收 nhận, thu|熟 chín (khẩu ngữ)|手 tay|瘦 gầy
shan|山 núi|-|闪 lóe sáng|扇 cái quạt
shen|深 sâu|神 thần|审 xét duyệt|肾 thận
shang|伤 bị thương|-|赏 thưởng|上 trên; lên
sheng|生 sinh|绳 dây thừng|省 tỉnh; tiết kiệm|剩 còn thừa
shu|书 sách|熟 chín; quen|鼠 chuột|树 cây
shua|刷 chải; quẹt|-|耍 đùa nghịch|-
shuo|说 nói|-|-|硕 to lớn
shuai|摔 ngã|-|甩 vung, vẩy|帅 đẹp trai
shui|-|-|水 nước|睡 ngủ
shuan|拴 buộc|-|-|涮 nhúng (lẩu)
shun|-|-|吮 mút|顺 thuận
shuang|双 đôi|-|爽 sảng khoái|-
ri|-|-|-|日 mặt trời; ngày
re|-|-|惹 chọc, gây|热 nóng
rao|-|饶 tha thứ|扰 quấy rầy|绕 đi vòng
rou|-|柔 mềm mại|-|肉 thịt
ran|-|然 (trong 然后) sau đó|染 nhuộm|-
ren|-|人 người|忍 nhịn|认 nhận ra
rang|嚷 (trong 嚷嚷) la lối|-|嚷 la hét|让 nhường; để cho
reng|扔 ném|仍 vẫn|-|-
rong|-|容 chứa; dung mạo|冗 rườm rà|-
ru|-|如 như|乳 sữa|入 vào
ruo|-|-|-|弱 yếu
rui|-|-|蕊 nhụy hoa|锐 sắc bén
ruan|-|-|软 mềm|-
run|-|-|-|润 ẩm, nhuận
`,
    zcs: `
zi|资 tài nguyên, vốn|-|紫 tím|字 chữ
za|扎 buộc, bó|杂 lẫn lộn|-|-
ze|-|责 trách nhiệm|-|仄 thanh trắc
zai|灾 tai họa|-|宰 giết mổ|在 ở, tại
zei|-|贼 tên trộm|-|-
zao|糟 tồi tệ|凿 đục|早 sớm|造 chế tạo
zou|邹 họ Trâu|-|走 đi|揍 đánh, đấm
zan|簪 cái trâm|咱 chúng ta|攒 tích góp|赞 khen
zen|-|-|怎 thế nào|-
zang|脏 bẩn|-|-|葬 chôn cất
zeng|增 tăng|-|-|赠 tặng
zong|宗 tông phái|-|总 tổng; luôn|粽 bánh ú
zu|租 thuê|足 chân; đủ|组 nhóm, tổ|-
zuo|-|昨 hôm qua|左 bên trái|坐 ngồi
zui|-|-|嘴 miệng|最 nhất
zuan|钻 khoan, chui|-|-|钻 kim cương
zun|尊 tôn trọng|-|-|-
ci|疵 tì vết|词 từ|此 này|次 lần
ca|擦 lau|-|-|-
ce|-|-|-|册 quyển, sổ
cai|猜 đoán|才 mới; tài năng|彩 màu sắc|菜 rau; món ăn
cao|操 thao tác|槽 máng|草 cỏ|-
cou|-|-|-|凑 gom góp
can|参 tham gia|残 tàn|惨 thảm|灿 rực rỡ
cen|参 (trong 参差) so le|岑 họ Sầm|-|-
cang|仓 kho|藏 giấu|-|-
ceng|噌 soạt, vụt|层 tầng, lớp|-|蹭 cọ, chà
cong|聪 thông minh|从 từ|-|-
cu|粗 thô, to|-|-|醋 giấm
cuo|搓 xoa, vò|-|-|错 sai
cui|催 thúc giục|-|璀 (trong 璀璨) lộng lẫy|脆 giòn
cuan|蹿 nhảy vọt|攒 gom, lắp ráp|-|窜 chạy tán loạn
cun|村 làng|存 cất, gửi|忖 suy xét|寸 tấc
si|丝 tơ, sợi|-|死 chết|四 số bốn
sa|撒 buông, thả|-|洒 rắc, vẩy|飒 vi vu; hiên ngang
se|-|-|-|色 màu
sai|塞 nhét|-|-|赛 thi đấu
sao|骚 quấy rối|-|扫 quét|臊 xấu hổ
sou|搜 tìm kiếm|-|-|嗽 (trong 咳嗽) ho
san|三 số ba|-|伞 cái ô|散 tan, giải tán
sen|森 rừng rậm|-|-|-
sang|桑 cây dâu|-|嗓 cổ họng|丧 mất
seng|僧 nhà sư|-|-|-
song|松 lỏng; cây thông|-|耸 nhún, dựng lên|送 tặng; tiễn
su|苏 (trong 苏醒) tỉnh lại|俗 phong tục|-|素 chay; giản dị
suo|缩 co lại|-|锁 khóa|-
sui|虽 tuy|随 theo|髓 tủy|岁 tuổi
suan|酸 chua|-|-|算 tính
sun|孙 cháu|-|损 tổn hại|-
`,
    zero: `
a|啊 a, ôi|-|-|-
o|噢 ồ|哦 hả? (nghi ngờ)|-|哦 à, ra vậy
e|-|鹅 ngỗng|恶 (trong 恶心) buồn nôn|饿 đói
ai|哀 đau buồn|癌 ung thư|矮 thấp, lùn|爱 yêu
ao|凹 lõm|熬 ninh; thức khuya|袄 áo bông|傲 kiêu ngạo
ou|欧 châu Âu|-|偶 ngẫu nhiên|怄 bực dọc
an|安 yên ổn|-|俺 tôi (phương ngữ)|暗 tối
en|恩 ơn|-|-|摁 ấn, nhấn
ang|肮 (trong 肮脏) bẩn thỉu|昂 ngẩng cao|-|盎 dạt dào
er|-|儿 con trai|耳 tai|二 số hai
yi|一 số một|姨 dì|椅 ghế|意 ý
ya|鸭 vịt|牙 răng|哑 câm|亚 châu Á
ye|噎 nghẹn|爷 ông nội|也 cũng|夜 đêm
yao|腰 eo, lưng|摇 lắc|咬 cắn|要 muốn, cần
you|优 ưu tú|油 dầu|有 có|右 bên phải
yan|烟 khói; thuốc lá|盐 muối|眼 mắt|燕 chim én
yin|音 âm thanh|银 bạc|饮 uống|印 in; con dấu
yang|秧 cây mạ|羊 cừu, dê|养 nuôi|样 kiểu, dáng
ying|鹰 đại bàng|赢 thắng|影 bóng|硬 cứng
yong|拥 ôm; ủng hộ|-|永 mãi mãi|用 dùng
yu|淤 ứ đọng|鱼 cá|雨 mưa|玉 ngọc
yue|约 hẹn|-|-|月 trăng; tháng
yuan|冤 oan|圆 tròn|远 xa|院 sân, viện
yun|晕 choáng|云 mây|允 cho phép|运 vận chuyển
wu|屋 nhà, phòng|无 không có|五 số năm|雾 sương mù
wa|挖 đào|娃 em bé|瓦 ngói|袜 tất, vớ
wo|窝 tổ, ổ|-|我 tôi|卧 nằm
wai|歪 lệch, méo|-|-|外 ngoài
wei|危 nguy hiểm|围 vây quanh|尾 đuôi|胃 dạ dày
wan|弯 cong|玩 chơi|碗 bát|万 mười nghìn
wen|温 ấm|闻 ngửi|稳 vững|问 hỏi
wang|汪 gâu gâu|王 vua|网 mạng, lưới|忘 quên
weng|翁 ông lão|-|-|瓮 cái vò
`
};

const DECK_META = [
    { id: 'bpmf', title: 'b p m f', note: 'Lip sounds' },
    { id: 'dtnl', title: 'd t n l', note: 'Tongue-tip sounds' },
    { id: 'gkh', title: 'g k h', note: 'Back-of-tongue sounds' },
    { id: 'jqx', title: 'j q x', note: 'Front-of-tongue sounds' },
    { id: 'zhchshr', title: 'zh ch sh r', note: 'Curled-tongue sounds' },
    { id: 'zcs', title: 'z c s', note: 'Flat-tongue sounds' },
    { id: 'zero', title: 'a o e y w', note: 'No initial consonant' }
];

/** Pitch shape of tones 1-4 as SVG paths in a 28x24 box. */
export const TONE_CONTOURS = ['M3 5H25', 'M3 18L25 4', 'M3 9L12 20L25 5', 'M3 4L25 20'];

const TONE_MARKS = {
    a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ'
};

/** Display spelling without a tone mark: lv -> lü */
export const plainPinyin = (syllable) => syllable.replace('v', 'ü');

/** Standard mark placement: a/e first, then the o of "ou", else the last vowel. */
export function markedPinyin(syllable, tone) {
    const s = plainPinyin(syllable);
    let at = s.search(/[ae]/);
    if (at < 0) at = s.indexOf('ou');
    if (at < 0) at = Math.max(...[...'iouü'].map(v => s.lastIndexOf(v)));
    return s.slice(0, at) + TONE_MARKS[s[at]][tone - 1] + s.slice(at + 1);
}

/** "ma" -> "m + a", "ju" -> "j + ü"; null for syllables with no initial. */
export function splitSyllable(syllable) {
    const m = plainPinyin(syllable).match(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcs])(.+)$/);
    if (!m) return null;
    const final = /[jqx]/.test(m[1]) ? m[2].replace(/^u/, 'ü') : m[2];
    return `${m[1]} + ${final}`;
}

function parseDeck(raw) {
    return raw.trim().split('\n').map(line => {
        const [syllable, ...cells] = line.split('|');
        return {
            syllable,
            tones: cells.map((cell, i) => {
                const gap = cell.indexOf(' ');
                return {
                    tone: i + 1,
                    hanzi: gap < 0 ? '' : cell.slice(0, gap),
                    meaning: gap < 0 ? '' : cell.slice(gap + 1)
                };
            })
        };
    });
}

export const PINYIN_DECKS = DECK_META.map(d => ({ ...d, cards: parseDeck(RAW[d.id]) }));
