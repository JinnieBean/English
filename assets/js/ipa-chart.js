import { escapeHtml } from './utils.js';

const DATA = {
  "vowels": [
    {
      "character": "iː",
      "imageSoundName": "a1",
      "optionLetter": [
        {
          "letter": "s_e_at",
          "sound": "seat"
        },
        {
          "letter": "gr_e_en",
          "sound": "green"
        },
        {
          "letter": "tr_e_e",
          "sound": "tree"
        }
      ]
    },
    {
      "character": "ɪ",
      "imageSoundName": "b1",
      "optionLetter": [
        {
          "letter": "s_it",
          "sound": "sit"
        },
        {
          "letter": "gr_in",
          "sound": "grin"
        },
        {
          "letter": "f_ish",
          "sound": "fish"
        }
      ]
    },
    {
      "character": "ʊ",
      "imageSoundName": "c1",
      "optionLetter": [
        {
          "letter": "g_o_od",
          "sound": "good"
        },
        {
          "letter": "f_o_ot",
          "sound": "foot"
        },
        {
          "letter": "p_ull",
          "sound": "pull"
        }
      ]
    },
    {
      "character": "uː",
      "imageSoundName": "d1",
      "optionLetter": [
        {
          "letter": "f_o_od",
          "sound": "food"
        },
        {
          "letter": "y_o_u",
          "sound": "you"
        },
        {
          "letter": "sh_o_e",
          "sound": "shoe"
        }
      ]
    },
    {
      "character": "e",
      "imageSoundName": "a2",
      "optionLetter": [
        {
          "letter": "h_e_ad",
          "sound": "head"
        },
        {
          "letter": "b_et",
          "sound": "bet"
        },
        {
          "letter": "s_a_id",
          "sound": "said"
        }
      ]
    },
    {
      "character": "ə",
      "imageSoundName": "b2",
      "optionLetter": [
        {
          "letter": "teach_e_r",
          "sound": "teacher"
        },
        {
          "letter": "_observ_e_r",
          "sound": "observer"
        },
        {
          "letter": "_about",
          "sound": "about"
        }
      ]
    },
    {
      "character": "ɜː",
      "imageSoundName": "c2",
      "optionLetter": [
        {
          "letter": "g_i_rl",
          "sound": "girl"
        },
        {
          "letter": "n_u_rse",
          "sound": "nurse"
        },
        {
          "letter": "_e_a_rth",
          "sound": "earth"
        }
      ]
    },
    {
      "character": "ɔː",
      "imageSoundName": "d2",
      "optionLetter": [
        {
          "letter": "w_a_lk",
          "sound": "walk"
        },
        {
          "letter": "d_o_or",
          "sound": "door"
        },
        {
          "letter": "f_o_ur",
          "sound": "four"
        }
      ]
    },
    {
      "character": "æ",
      "imageSoundName": "a3",
      "optionLetter": [
        {
          "letter": "h_ad",
          "sound": "had"
        },
        {
          "letter": "l_amb",
          "sound": "lamb"
        },
        {
          "letter": "_apple",
          "sound": "apple"
        }
      ]
    },
    {
      "character": "ʌ",
      "imageSoundName": "b3",
      "optionLetter": [
        {
          "letter": "c_up",
          "sound": "cup"
        },
        {
          "letter": "l_ove",
          "sound": "love"
        },
        {
          "letter": "m_oney",
          "sound": "money"
        }
      ]
    },
    {
      "character": "ɑː",
      "imageSoundName": "c3",
      "optionLetter": [
        {
          "letter": "h_e_a_rt",
          "sound": "heart"
        },
        {
          "letter": "d_a_rk",
          "sound": "dark"
        },
        {
          "letter": "j_a_r",
          "sound": "jar"
        }
      ]
    },
    {
      "character": "ɒ",
      "imageSoundName": "d3",
      "optionLetter": [
        {
          "letter": "h_ot",
          "sound": "hot"
        },
        {
          "letter": "st_op",
          "sound": "stop"
        },
        {
          "letter": "w_ant",
          "sound": "want"
        }
      ]
    }
  ],
  "diphthongs": [
    {
      "character": "ɪə",
      "imageSoundName": "f1",
      "optionLetter": [
        {
          "letter": "y_e_ar",
          "sound": "year"
        },
        {
          "letter": "b_e_er",
          "sound": "beer"
        },
        {
          "letter": "_e_a_r",
          "sound": "ear"
        }
      ]
    },
    {
      "character": "eə",
      "imageSoundName": "g1",
      "optionLetter": [
        {
          "letter": "ch_a_i_r",
          "sound": "chair"
        },
        {
          "letter": "wh_e_r_e",
          "sound": "where"
        },
        {
          "letter": "th_e_r_e",
          "sound": "there"
        }
      ]
    },
    {
      "character": "əʊ",
      "imageSoundName": "f2",
      "optionLetter": [
        {
          "letter": "j_oke",
          "sound": "joke"
        },
        {
          "letter": "v_ote",
          "sound": "vote"
        },
        {
          "letter": "thr_o_w",
          "sound": "throwoption"
        }
      ]
    },
    {
      "character": "aʊ",
      "imageSoundName": "g2",
      "optionLetter": [
        {
          "letter": "v_o_w",
          "sound": "vow"
        },
        {
          "letter": "l_o_unge",
          "sound": "lounge"
        },
        {
          "letter": "_o_ut",
          "sound": "out"
        }
      ]
    },
    {
      "character": "ʊə",
      "imageSoundName": "h2",
      "optionLetter": [
        {
          "letter": "s_e_w_e_r",
          "sound": "sewer"
        },
        {
          "letter": "f_e_w_e_r",
          "sound": "fewer"
        },
        {
          "letter": "fl_u_ent",
          "sound": "fluent"
        }
      ]
    },
    {
      "character": "eɪ",
      "imageSoundName": "f3",
      "optionLetter": [
        {
          "letter": "th_e_y",
          "sound": "they"
        },
        {
          "letter": "b_athe",
          "sound": "bathe"
        },
        {
          "letter": "w_a_y",
          "sound": "way"
        }
      ]
    },
    {
      "character": "aɪ",
      "imageSoundName": "g3",
      "optionLetter": [
        {
          "letter": "th_i_g_h",
          "sound": "thigh"
        },
        {
          "letter": "d_ice",
          "sound": "dice"
        },
        {
          "letter": "m_y",
          "sound": "my"
        }
      ]
    },
    {
      "character": "ɔɪ",
      "imageSoundName": "h3",
      "optionLetter": [
        {
          "letter": "j_o_y",
          "sound": "joy"
        },
        {
          "letter": "n_o_ise",
          "sound": "noise"
        },
        {
          "letter": "ch_o_ice",
          "sound": "choice"
        }
      ]
    }
  ],
  "consonants": [
    {
      "character": "p",
      "imageSoundName": "a4",
      "optionLetter": [
        {
          "letter": "_pull",
          "sound": "pull"
        },
        {
          "letter": "sto_p",
          "sound": "stop"
        },
        {
          "letter": "a_p_ple",
          "sound": "apple"
        }
      ]
    },
    {
      "character": "f",
      "imageSoundName": "b4",
      "optionLetter": [
        {
          "letter": "_four",
          "sound": "four"
        },
        {
          "letter": "_food",
          "sound": "food"
        },
        {
          "letter": "_fish",
          "sound": "fish"
        }
      ]
    },
    {
      "character": "t",
      "imageSoundName": "c4",
      "optionLetter": [
        {
          "letter": "_tree",
          "sound": "tree"
        },
        {
          "letter": "s_top",
          "sound": "stop"
        },
        {
          "letter": "wan_t",
          "sound": "want"
        }
      ]
    },
    {
      "character": "θ",
      "imageSoundName": "d4",
      "optionLetter": [
        {
          "letter": "ear_t_h",
          "sound": "earth"
        },
        {
          "letter": "_t_high",
          "sound": "thigh"
        },
        {
          "letter": "_t_hrow",
          "sound": "throwoption"
        }
      ]
    },
    {
      "character": "tʃ",
      "imageSoundName": "e4",
      "optionLetter": [
        {
          "letter": "tea_c_her",
          "sound": "teacher"
        },
        {
          "letter": "_c_hair",
          "sound": "chair"
        },
        {
          "letter": "_c_hoice",
          "sound": "choice"
        }
      ]
    },
    {
      "character": "s",
      "imageSoundName": "f4",
      "optionLetter": [
        {
          "letter": "_stop",
          "sound": "stop"
        },
        {
          "letter": "_sit",
          "sound": "sit"
        },
        {
          "letter": "fa_st",
          "sound": "fast"
        }
      ]
    },
    {
      "character": "ʃ",
      "imageSoundName": "g4",
      "optionLetter": [
        {
          "letter": "_s_hoe",
          "sound": "shoe"
        },
        {
          "letter": "fi_s_h",
          "sound": "fish"
        },
        {
          "letter": "_sure",
          "sound": "sure"
        }
      ]
    },
    {
      "character": "k",
      "imageSoundName": "h4",
      "optionLetter": [
        {
          "letter": "wal_k",
          "sound": "walk"
        },
        {
          "letter": "dar_k",
          "sound": "dark"
        },
        {
          "letter": "_cup",
          "sound": "cup"
        }
      ]
    },
    {
      "character": "b",
      "imageSoundName": "a5",
      "optionLetter": [
        {
          "letter": "_bet",
          "sound": "bet"
        },
        {
          "letter": "a_bout",
          "sound": "about"
        },
        {
          "letter": "_beer",
          "sound": "beer"
        }
      ]
    },
    {
      "character": "v",
      "imageSoundName": "b5",
      "optionLetter": [
        {
          "letter": "obser_ver",
          "sound": "observer"
        },
        {
          "letter": "_vow",
          "sound": "vow"
        },
        {
          "letter": "_vote",
          "sound": "vote"
        }
      ]
    },
    {
      "character": "d",
      "imageSoundName": "c5",
      "optionLetter": [
        {
          "letter": "_door",
          "sound": "door"
        },
        {
          "letter": "foo_d",
          "sound": "food"
        },
        {
          "letter": "sai_d",
          "sound": "said"
        }
      ]
    },
    {
      "character": "ð",
      "imageSoundName": "d5",
      "optionLetter": [
        {
          "letter": "_t_hey",
          "sound": "they"
        },
        {
          "letter": "_t_here",
          "sound": "there"
        },
        {
          "letter": "ba_t_he",
          "sound": "bathe"
        }
      ]
    },
    {
      "character": "dʒ",
      "imageSoundName": "e5",
      "optionLetter": [
        {
          "letter": "_joke",
          "sound": "joke"
        },
        {
          "letter": "_joy",
          "sound": "joy"
        },
        {
          "letter": "loun_ge",
          "sound": "lounge"
        }
      ]
    },
    {
      "character": "z",
      "imageSoundName": "f5",
      "optionLetter": [
        {
          "letter": "ob_server",
          "sound": "observer"
        },
        {
          "letter": "noi_se",
          "sound": "noise"
        },
        {
          "letter": "pre_sident",
          "sound": "president"
        }
      ]
    },
    {
      "character": "ʒ",
      "imageSoundName": "g5",
      "optionLetter": [
        {
          "letter": "ca_sual",
          "sound": "casual"
        },
        {
          "letter": "mea_sure",
          "sound": "measure"
        },
        {
          "letter": "plea_sure",
          "sound": "pleasure"
        }
      ]
    },
    {
      "character": "g",
      "imageSoundName": "h5",
      "optionLetter": [
        {
          "letter": "_grin",
          "sound": "grin"
        },
        {
          "letter": "_green",
          "sound": "green"
        },
        {
          "letter": "_girl",
          "sound": "girl"
        }
      ]
    },
    {
      "character": "h",
      "imageSoundName": "a6",
      "optionLetter": [
        {
          "letter": "_hot",
          "sound": "hot"
        },
        {
          "letter": "_head",
          "sound": "head"
        },
        {
          "letter": "_heart",
          "sound": "heart"
        }
      ]
    },
    {
      "character": "m",
      "imageSoundName": "b6",
      "optionLetter": [
        {
          "letter": "_money",
          "sound": "money"
        },
        {
          "letter": "la_m_b",
          "sound": "lamb"
        },
        {
          "letter": "_my",
          "sound": "my"
        }
      ]
    },
    {
      "character": "n",
      "imageSoundName": "c6",
      "optionLetter": [
        {
          "letter": "gri_n",
          "sound": "grin"
        },
        {
          "letter": "gree_n",
          "sound": "green"
        },
        {
          "letter": "_nurse",
          "sound": "nurse"
        }
      ]
    },
    {
      "character": "ŋ",
      "imageSoundName": "d6",
      "optionLetter": [
        {
          "letter": "si_n_g",
          "sound": "sing"
        },
        {
          "letter": "e_n_glish",
          "sound": "english"
        },
        {
          "letter": "dra_nk",
          "sound": "drank"
        }
      ]
    },
    {
      "character": "r",
      "imageSoundName": "e6",
      "optionLetter": [
        {
          "letter": "_rule",
          "sound": "rule"
        },
        {
          "letter": "g_rin",
          "sound": "grin"
        },
        {
          "letter": "t_ree",
          "sound": "tree"
        }
      ]
    },
    {
      "character": "l",
      "imageSoundName": "f6",
      "optionLetter": [
        {
          "letter": "pu_l_l",
          "sound": "pull"
        },
        {
          "letter": "_love",
          "sound": "love"
        },
        {
          "letter": "ru_le",
          "sound": "rule"
        }
      ]
    },
    {
      "character": "w",
      "imageSoundName": "g6",
      "optionLetter": [
        {
          "letter": "_want",
          "sound": "want"
        },
        {
          "letter": "_way",
          "sound": "way"
        },
        {
          "letter": "_w_here",
          "sound": "where"
        }
      ]
    },
    {
      "character": "j",
      "imageSoundName": "h6",
      "optionLetter": [
        {
          "letter": "_year",
          "sound": "year"
        },
        {
          "letter": "_yes",
          "sound": "yes"
        },
        {
          "letter": "_yellow",
          "sound": "yellow"
        }
      ]
    }
  ]
};

const AUDIO_BASE = 'assets/audio/ipa/';
const IMG_BASE = 'assets/images/ipa/';

// Articulation diagrams (mouth position + side diagram) and lesson links
// extracted from pronunciation_units and stored locally as lightweight SVGs.
const PHONEME_MEDIA = {
    'iː': { mouth: 'tom/020.svg', diagram: 'bubble/020.svg', unitId: 'nFOK3nuebCCBSC1hpfWd', kind: 'Long vowel' },
    'ɪ':  { mouth: 'tom/030.svg', diagram: 'bubble/030.svg', unitId: 'MlAWtPO3L7EnSmrUEIki', kind: 'Short vowel' },
    'ʊ':  { mouth: 'tom/120.svg', diagram: 'bubble/120.svg', unitId: '6UyURVLc8Fu4Kku5IAZK', kind: 'Short vowel' },
    'uː': { mouth: 'tom/110.svg', diagram: 'bubble/110.svg', unitId: 'RP2icrHAHRpPQsYJSVCN', kind: 'Long vowel' },
    'e':  { mouth: 'tom/050.svg', diagram: 'bubble/050.svg', unitId: 'hiMnXA7u0axzBw1mOe1W', kind: 'Short vowel' },
    'ə':  { mouth: 'tom/070.svg', diagram: 'bubble/070.svg', unitId: 'p0SV4yusYCElxArmM6qY', kind: 'Schwa vowel' },
    'ɜː': { mouth: 'tom/100.svg', diagram: 'bubble/100.svg', unitId: '1IMKfOlQO7sywlxWm5NQ', kind: 'Long vowel' },
    'ɔː': { mouth: 'tom/140.svg', diagram: 'bubble/140.svg', unitId: 'nOukHz2Opo85K79CGveV', kind: 'Long vowel' },
    'æ':  { mouth: 'tom/060.svg', diagram: 'bubble/060.svg', unitId: 'OuGtK0kL3CsqbBohwWLN', kind: 'Short vowel' },
    'ʌ':  { mouth: 'tom/080.svg', diagram: 'bubble/080.svg', unitId: '4fP6P3kHWcXLulTkeaUB', kind: 'Short vowel' },
    'ɑː': { mouth: 'tom/090.svg', diagram: 'bubble/090.svg', unitId: '4VFuyIayzxpz2ZdIxZwZ', kind: 'Long vowel' },
    'ɒ':  { kind: 'Short vowel (UK)' },
    'ɪə': { kind: 'Diphthong (UK)' },
    'eə': { kind: 'Diphthong (UK)' },
    'əʊ': { mouth: 'tom/130.svg', diagram: 'bubble/130.svg', unitId: 'E1hlDcp8EtgkbV0IbpMU', kind: 'Diphthong' },
    'aʊ': { mouth: 'tom/090.svg', diagram: 'bubble/090.svg', unitId: 'O2C9oZ6EI3XOQwcccRo8', kind: 'Diphthong' },
    'ʊə': { kind: 'Diphthong (UK)' },
    'eɪ': { mouth: 'tom/040.svg', diagram: 'bubble/040.svg', unitId: 'MQSGoOrdugKavNAIpXhJ', kind: 'Diphthong' },
    'aɪ': { mouth: 'tom/090.svg', diagram: 'bubble/090.svg', unitId: 'ePLS3B0SSr2egSBiNHt3', kind: 'Diphthong' },
    'ɔɪ': { mouth: 'tom/140.svg', diagram: 'bubble/140.svg', unitId: '60KLx7pj6OswDti5e5Ln', kind: 'Diphthong' },
    'p':  { mouth: 'tom/150.svg', diagram: 'bubble/150.svg', unitId: '1YzJ09CRDlLRlJxZg4B6', kind: 'Voiceless consonant' },
    'f':  { mouth: 'tom/200.svg', diagram: 'bubble/180.svg', unitId: 'ejsWqoedt1gSM5Flo5rZ', kind: 'Voiceless consonant' },
    't':  { mouth: 'tom/170.svg', diagram: 'bubble/160.svg', unitId: 'GOUmhbvW382rzsvto2my', kind: 'Voiceless consonant' },
    'θ':  { mouth: 'tom/210.svg', diagram: 'bubble/190.svg', unitId: 'slwtmYsa5zilkt9FAtKC', kind: 'Voiceless consonant' },
    'tʃ': { mouth: 'tom/190.svg', diagram: 'bubble/210.svg', unitId: 'SrdHhWl3qFNVqjGCHceD', kind: 'Voiceless consonant' },
    's':  { mouth: 'tom/180.svg', diagram: 'bubble/200.svg', unitId: 'WfSDWwKKiFJ0xBxPxVCp', kind: 'Voiceless consonant' },
    'ʃ':  { mouth: 'tom/190.svg', diagram: 'bubble/210.svg', unitId: 'fjKRQUzDyU0E1B7kqtiz', kind: 'Voiceless consonant' },
    'k':  { mouth: 'tom/160.svg', diagram: 'bubble/170.svg', unitId: 't2c8nMvSh1rVyl208vNu', kind: 'Voiceless consonant' },
    'b':  { mouth: 'tom/150.svg', diagram: 'bubble/151.svg', unitId: 'sitNGkg9kImH5NOfPyDx', kind: 'Voiced consonant' },
    'v':  { mouth: 'tom/200.svg', diagram: 'bubble/181.svg', unitId: '65Xd4YYUMqL5UzEcOLF3', kind: 'Voiced consonant' },
    'd':  { mouth: 'tom/170.svg', diagram: 'bubble/161.svg', unitId: 'Qlbb3Y50ContjYqALCJQ', kind: 'Voiced consonant' },
    'ð':  { mouth: 'tom/210.svg', diagram: 'bubble/191.svg', unitId: 'LqmaOpKALMkBeixnMfoW', kind: 'Voiced consonant' },
    'dʒ': { mouth: 'tom/190.svg', diagram: 'bubble/211.svg', unitId: '5LJUOzoSuazlrDAO2fbD', kind: 'Voiced consonant' },
    'z':  { mouth: 'tom/180.svg', diagram: 'bubble/201.svg', unitId: '7J0nJvxPp2mp6uQy9RDN', kind: 'Voiced consonant' },
    'ʒ':  { mouth: 'tom/190.svg', diagram: 'bubble/211.svg', unitId: 'rvBopz8w84REKn64hrfb', kind: 'Voiced consonant' },
    'g':  { mouth: 'tom/160.svg', diagram: 'bubble/171.svg', unitId: 'CYh8OxqdjMGOKU28EMc3', kind: 'Voiced consonant' },
    'h':  { mouth: 'tom/160.svg', diagram: 'bubble/220.svg', unitId: 'pYypwqVHao29ZAfem9CR', kind: 'Voiceless consonant' },
    'm':  { mouth: 'tom/150.svg', diagram: 'bubble/240.svg', unitId: 'JSrrsVNqqNUwFn1LkOkK', kind: 'Nasal consonant' },
    'n':  { mouth: 'tom/170.svg', diagram: 'bubble/230.svg', unitId: 'BShqCgzw3fq8HPyVJ54S', kind: 'Nasal consonant' },
    'ŋ':  { mouth: 'tom/160.svg', diagram: 'bubble/250.svg', unitId: 'PgEl5QrwG12oU9f0kbBZ', kind: 'Nasal consonant' },
    'r':  { mouth: 'tom/220.svg', diagram: 'bubble/270.svg', unitId: '5EnvIyHLHOmQrfmUw7MY', kind: 'Consonant' },
    'l':  { mouth: 'tom/170.svg', diagram: 'bubble/260.svg', unitId: 'AcsnbC7AECTn5J6hYHnf', kind: 'Consonant' },
    'w':  { mouth: 'tom/230.svg', diagram: 'bubble/280.svg', unitId: 'TwYSFGstWDYFTNsu6XJu', kind: 'Consonant' },
    'j':  { mouth: 'tom/240.svg', diagram: 'bubble/290.svg', unitId: 'o0vIAjwQEaBINn3qtgOr', kind: 'Consonant' }
};

const audioCache = new Map();
const preloadedImages = new Set();

function preloadPhoneme(item) {
    if (!item) return;
    // Only preload lightweight SVG diagrams on hover; load MP3 on demand when clicked.
    const meta = PHONEME_MEDIA[item.character];
    if (meta?.mouth && !preloadedImages.has(meta.mouth)) {
        preloadedImages.add(meta.mouth);
        const img = new Image();
        img.src = `${IMG_BASE}${meta.mouth}`;
    }
    if (meta?.diagram && !preloadedImages.has(meta.diagram)) {
        preloadedImages.add(meta.diagram);
        const img = new Image();
        img.src = `${IMG_BASE}${meta.diagram}`;
    }
}

let curAudio = null;
let wordMenu = null;
let selectedTile = null;
let activeTile = null;
let hoverClearTimer = null;

function showToast(msg) {
    const toast = document.getElementById('ipa-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('show'), 1800);
}

function clearPlaying() {
    document.querySelectorAll('.ipa-tile.playing, .ipa-word-menu button.playing, .ipa-panel-visual.playing, .ipa-panel-word-btn.playing')
        .forEach(x => x.classList.remove('playing'));
}

function playSound(name, targetEl) {
    const src = `${AUDIO_BASE}${encodeURIComponent(name)}.mp3`;
    if (curAudio) {
        curAudio.pause();
        curAudio.currentTime = 0;
    }
    clearPlaying();

    let audio = audioCache.get(name);
    if (!audio) {
        audio = new Audio(src);
        audio.preload = 'auto';
        audioCache.set(name, audio);
    } else {
        audio.currentTime = 0;
    }
    curAudio = audio;

    if (targetEl) targetEl.classList.add('playing');
    audio.onended = () => {
        if (curAudio === audio) clearPlaying();
    };
    audio.onerror = () => {
        if (curAudio !== audio) return;
        clearPlaying();
        showToast(`Could not play audio: ${name}`);
    };
    audio.play().catch((err) => {
        if (curAudio !== audio || err?.name === 'AbortError') return;
        clearPlaying();
        showToast(`Click again to play: ${name}`);
    });
}

function cancelHoverClear() {
    if (hoverClearTimer) {
        clearTimeout(hoverClearTimer);
        hoverClearTimer = null;
    }
}

function clearHover() {
    cancelHoverClear();
    if (activeTile) {
        activeTile.classList.remove('hovered');
        activeTile = null;
    }
    document.body.classList.remove('ipa-chart-dim');
}

function closeWordMenu() {
    if (wordMenu) {
        const old = wordMenu;
        wordMenu = null;
        old.remove();
    }
}

function scheduleHoverClear(el, relatedTarget) {
    if (activeTile !== el) return;
    cancelHoverClear();
    if (wordMenu && wordMenu._tile === el && relatedTarget && wordMenu.contains(relatedTarget)) return;
    hoverClearTimer = setTimeout(() => {
        if (activeTile !== el) return;
        const overMenu = wordMenu && wordMenu._tile === el && wordMenu.matches(':hover');
        if (overMenu) return;
        const hovered = document.querySelector('.ipa-tile:hover');
        if (hovered && hovered !== el) {
            setHover(hovered);
            return;
        }
        if (!el.matches(':hover')) clearHover();
    }, 35);
}

function setHover(el) {
    cancelHoverClear();
    if (activeTile === el) {
        document.body.classList.add('ipa-chart-dim');
        return;
    }
    if (activeTile) activeTile.classList.remove('hovered');
    if (wordMenu) closeWordMenu();
    activeTile = el;
    el.classList.add('hovered');
    document.body.classList.add('ipa-chart-dim');
}

function positionWordMenu(el) {
    if (!wordMenu) return;
    const r = el.getBoundingClientRect();
    const w = 172;
    const gap = 2;
    let left = r.right + gap;
    let top = r.top;
    let side = 'menu-right';
    if (left + w > window.innerWidth - 8) {
        left = r.left - w - gap;
        side = 'menu-left';
    }
    if (top + wordMenu.offsetHeight > window.innerHeight - 8) {
        top = window.innerHeight - wordMenu.offsetHeight - 8;
    }
    top = Math.max(8, top);
    left = Math.max(8, left);
    wordMenu.classList.remove('menu-right', 'menu-left');
    wordMenu.classList.add(side);
    wordMenu.style.left = `${left}px`;
    wordMenu.style.top = `${top}px`;
}

function showWordMenu(item, el) {
    cancelHoverClear();
    if (wordMenu && wordMenu._tile === el) {
        closeWordMenu();
        return;
    }
    closeWordMenu();

    wordMenu = document.createElement('div');
    wordMenu.className = 'ipa-word-menu';
    wordMenu._tile = el;
    wordMenu.addEventListener('mouseenter', cancelHoverClear);
    wordMenu.addEventListener('mouseleave', e => scheduleHoverClear(el, e.relatedTarget));

    const title = document.createElement('div');
    title.className = 'ipa-word-menu-title';
    title.textContent = `${item.character} · example words`;
    wordMenu.appendChild(title);

    item.optionLetter.forEach(opt => {
        const b = document.createElement('button');
        b.type = 'button';
        const cleanWord = opt.letter.replaceAll('_', '');
        const displayWord = opt.sound === 'throwoption' ? 'throw' : opt.sound;
        b.innerHTML = `${escapeHtml(displayWord)}<span class="ipa-word-pattern">${escapeHtml(cleanWord)}</span>`;
        b.addEventListener('click', e => {
            e.stopPropagation();
            playSound(opt.sound, b);
        });
        wordMenu.appendChild(b);
    });

    document.body.appendChild(wordMenu);
    positionWordMenu(el);
}

function closeSoundPanel() {
    const workspace = document.getElementById('ipa-workspace');
    const panel = document.getElementById('ipa-detail-panel');
    if (selectedTile) {
        selectedTile.classList.remove('selected');
        selectedTile = null;
    }
    if (workspace) workspace.classList.remove('has-panel');
    if (panel) {
        panel.hidden = true;
        panel.innerHTML = '';
    }
}

function openSoundPanel(item, tileEl) {
    closeWordMenu();
    clearHover();

    const workspace = document.getElementById('ipa-workspace');
    const panel = document.getElementById('ipa-detail-panel');
    if (!panel || !workspace) {
        playSound(item.imageSoundName, tileEl);
        return;
    }

    if (selectedTile && selectedTile !== tileEl) {
        selectedTile.classList.remove('selected');
    }
    selectedTile = tileEl || null;
    if (selectedTile) selectedTile.classList.add('selected');

    const meta = PHONEME_MEDIA[item.character] || {};

    const visualHtml = (meta.mouth && meta.diagram)
        ? `<button type="button" class="ipa-panel-visual" title="Click to replay /${escapeHtml(item.character)}/" aria-label="Replay /${escapeHtml(item.character)}/ sound">
                <div class="ipa-panel-imgs">
                    <figure class="ipa-panel-fig">
                        <img src="${IMG_BASE}${meta.mouth}" alt="Mouth position for /${escapeHtml(item.character)}/" decoding="async">
                        <figcaption>Mouth position</figcaption>
                    </figure>
                    <figure class="ipa-panel-fig">
                        <img src="${IMG_BASE}${meta.diagram}" alt="Articulation diagram for /${escapeHtml(item.character)}/" decoding="async">
                        <figcaption>Articulation diagram</figcaption>
                    </figure>
                </div>
                <span class="ipa-panel-replay-hint">🔊 Tap image to replay /${escapeHtml(item.character)}/</span>
           </button>`
        : `<button type="button" class="ipa-panel-visual ipa-panel-visual-fallback" title="Click to replay /${escapeHtml(item.character)}/" aria-label="Replay /${escapeHtml(item.character)}/ sound">
                <span class="ipa-panel-big-symbol">/${escapeHtml(item.character)}/</span>
                <span class="ipa-panel-replay-hint">🔊 Tap to replay /${escapeHtml(item.character)}/</span>
           </button>`;

    const wordsHtml = (item.optionLetter || []).map(opt => {
        const displayWord = opt.sound === 'throwoption' ? 'throw' : opt.sound;
        return `<button type="button" class="ipa-panel-word-btn" data-sound="${escapeHtml(opt.sound)}">🔊 ${escapeHtml(displayWord)}</button>`;
    }).join('');

    const lessonHtml = meta.unitId
        ? `<a class="ipa-panel-lesson-link" href="pronunciation_lesson.html?id=${encodeURIComponent(meta.unitId)}&type=unit">Full pronunciation guide &rarr;</a>`
        : '';

    panel.innerHTML = `
        <div class="ipa-panel-header">
            <div class="ipa-panel-title-group">
                <span class="ipa-panel-symbol">/${escapeHtml(item.character)}/</span>
                ${meta.kind ? `<span class="ipa-panel-kind">${escapeHtml(meta.kind)}</span>` : ''}
            </div>
            <button type="button" class="ipa-panel-close" aria-label="Close">&times;</button>
        </div>
        ${visualHtml}
        <div class="ipa-panel-words">
            <span class="ipa-panel-words-label">Example words:</span>
            <div class="ipa-panel-words-list">${wordsHtml}</div>
        </div>
        ${lessonHtml ? `<div class="ipa-panel-footer">${lessonHtml}</div>` : ''}
    `;

    const visualBtn = panel.querySelector('.ipa-panel-visual');
    visualBtn?.addEventListener('click', () => playSound(item.imageSoundName, visualBtn));

    panel.querySelectorAll('.ipa-panel-word-btn').forEach(btn => {
        btn.addEventListener('click', () => playSound(btn.dataset.sound, btn));
    });

    panel.querySelector('.ipa-panel-close')?.addEventListener('click', closeSoundPanel);

    const wasHidden = panel.hidden;
    panel.hidden = false;
    workspace.classList.add('has-panel');

    playSound(item.imageSoundName, visualBtn);

    if (wasHidden && window.matchMedia('(max-width: 1080px)').matches) {
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function createTile(item) {
    const el = document.createElement('div');
    el.className = 'ipa-tile';
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', `Play phoneme ${item.character}`);
    el.innerHTML = `<button type="button" class="ipa-play-corner" aria-label="Show example words for ${escapeHtml(item.character)}"></button><span class="ipa-symbol">${escapeHtml(item.character)}</span>`;

    el.addEventListener('mouseenter', () => {
        setHover(el);
        preloadPhoneme(item);
    });
    el.addEventListener('focus', () => preloadPhoneme(item));
    el.addEventListener('touchstart', () => preloadPhoneme(item), { passive: true });
    el.addEventListener('mouseleave', e => scheduleHoverClear(el, e.relatedTarget));
    el.addEventListener('click', e => {
        if (e.target.closest('.ipa-play-corner')) return;
        e.stopPropagation();
        openSoundPanel(item, el);
    });
    el.addEventListener('keydown', e => {
        if (e.target.closest('.ipa-play-corner')) return;
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openSoundPanel(item, el);
        }
    });
    el.querySelector('.ipa-play-corner').addEventListener('click', e => {
        e.stopPropagation();
        showWordMenu(item, el);
    });
    return el;
}

function createGroup(label, items, gridClass, ribbonClass) {
    const group = document.createElement('section');
    group.className = 'ipa-group';
    group.innerHTML = `<div class="ipa-ribbon ${ribbonClass || ''}">${escapeHtml(label)}</div>`;
    const grid = document.createElement('div');
    grid.className = `ipa-sound-grid ${gridClass}`;
    items.forEach(item => grid.appendChild(createTile(item)));
    group.appendChild(grid);
    return group;
}

document.addEventListener('DOMContentLoaded', () => {
    const content = document.getElementById('ipa-chart-content');
    if (!content) return;

    const top = document.createElement('div');
    top.className = 'ipa-vowel-diph';
    top.appendChild(createGroup('vowels', DATA.vowels, 'ipa-vowel-grid'));
    top.appendChild(createGroup('diphthongs', DATA.diphthongs, 'ipa-diph-grid', 'diph'));

    content.innerHTML = '';
    content.appendChild(top);
    content.appendChild(createGroup('consonants', DATA.consonants, 'ipa-con-grid', 'con'));

    const helpBtn = document.getElementById('ipa-help-btn');
    const helpPanel = document.getElementById('ipa-help-panel');
    if (helpBtn && helpPanel) {
        helpBtn.addEventListener('click', e => {
            e.stopPropagation();
            closeWordMenu();
            helpPanel.classList.toggle('open');
        });
    }

    document.addEventListener('click', e => {
        if (!e.target.closest('.ipa-tile') && !e.target.closest('.ipa-word-menu')) {
            closeWordMenu();
        }
        if (helpPanel && helpBtn && !helpPanel.contains(e.target) && e.target !== helpBtn) {
            helpPanel.classList.remove('open');
        }
    });

    window.addEventListener('resize', () => {
        if (wordMenu && wordMenu._tile) positionWordMenu(wordMenu._tile);
    });
    window.addEventListener('scroll', () => {
        if (wordMenu && wordMenu._tile) positionWordMenu(wordMenu._tile);
    }, { passive: true });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape') {
            closeSoundPanel();
            closeWordMenu();
            clearHover();
            helpPanel?.classList.remove('open');
        }
    });
});
