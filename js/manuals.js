(function (global) {
  'use strict';

  const Xiangqi = (global.Xiangqi = global.Xiangqi || {});
  const { INITIAL_FEN } = Xiangqi.Constants;
  const STORAGE_KEY = 'moyun_xiangqi_user_manuals_v1';

  const BUILTIN_MANUALS = [
    {
      id: 'opening-zhongpao-pingfengma',
      title: '中炮过河车对屏风马',
      category: 'opening',
      categoryLabel: '名局布局',
      description: '中国象棋最具代表性的经典布局，红方中炮急进过河车压制，黑方屏风马稳扎稳打。',
      fen: INITIAL_FEN,
      moves: [
        { iccs: 'h2e2', comment: '红方中炮开局，直指黑方中路薄弱的五路卒。' },
        { iccs: 'h9g7', comment: '黑方跳正马保护中卒，奠定屏风马阵型基础。' },
        { iccs: 'h0g2', comment: '红方跃马护中兵，准备出动右侧直车。' },
        { iccs: 'i9h9', comment: '黑方亮出左直车，抢占肋道或准备邀兑。' },
        { iccs: 'i0h0', comment: '红方出直车，双大子配合准备过河施压。' },
        { iccs: 'b9c7', comment: '黑方跳起左马，双马护中“屏风马”正式成形。' },
        { iccs: 'c3c4', comment: '红方挺七路兵，既活通七路马路，又限制黑方三路马。' },
        { iccs: 'g6g5', comment: '黑方对挺七卒，针锋相对争夺河界先机。' },
        { iccs: 'h0h6', comment: '红方果断过河车占据巡河卒林线，准备平车压马。' },
        { iccs: 'h7i7', comment: '黑方平炮兑车，意在逼退或兑掉红方活跃的过河车。' },
        { iccs: 'h6g6', comment: '红方避兑平车压马，同时牵制黑方卒林防线。' },
        { iccs: 'c6c5', comment: '黑方挺三卒制马，寻找反击空间。' },
        { iccs: 'b0c2', comment: '红方左马盘河前出，双马连环蓄势待发。' },
        { iccs: 'd9e8', comment: '黑方补士巩固中宫，防备中路空虚。' }
      ]
    },
    {
      id: 'opening-shunpao-zhiche-hengche',
      title: '顺炮直车对横车',
      category: 'opening',
      categoryLabel: '名局布局',
      description: '攻杀激烈的经典顺炮变例，双方同向架中炮，直车与横车展开高速对攻。',
      fen: INITIAL_FEN,
      moves: [
        { iccs: 'h2e2', comment: '红方架起中炮，抢占中路先手。' },
        { iccs: 'h7e7', comment: '黑方同向还架中炮，形成针锋相对的顺炮局。' },
        { iccs: 'h0g2', comment: '红方起正马，为出直车铺平道路。' },
        { iccs: 'h9g7', comment: '黑方同样跳正马护中卒。' },
        { iccs: 'i0h0', comment: '红方选择出直车，准备快速下二路抢占要道。' },
        { iccs: 'i9i8', comment: '黑方不走直车而起横车，灵活寻找肋道切入点。' },
        { iccs: 'b0c2', comment: '红方补齐左马，阵型舒展。' },
        { iccs: 'i8d8', comment: '黑方横车平占四路肋道，准备发难。' },
        { iccs: 'h0h4', comment: '红方直车巡河，兼顾攻守。' },
        { iccs: 'b9a7', comment: '黑方跳边马避开兑子并亮出左侧炮车通道。' },
        { iccs: 'c3c4', comment: '红方挺七路兵活通左翼子力。' },
        { iccs: 'b7b3', comment: '黑方左炮过河瞄准红方七路马，拉开对攻序幕。' }
      ]
    },
    {
      id: 'opening-xianrenzhilu-zudipao',
      title: '仙人指路对卒底炮',
      category: 'opening',
      categoryLabel: '名局布局',
      description: '近代象棋最为流行的试探性开局之一，以静制动，布局变化深远灵活。',
      fen: INITIAL_FEN,
      moves: [
        { iccs: 'c3c4', comment: '红方“仙人指路”，挺七路兵试探黑方应法。' },
        { iccs: 'b7c7', comment: '黑方还以“卒底炮”，直接瞄准红方七兵后方空档。' },
        { iccs: 'b2e2', comment: '红方顺势架中炮，反击黑方中路。' },
        { iccs: 'h9g7', comment: '黑方跳正马护中卒，稳固后防。' },
        { iccs: 'b0c2', comment: '红方起左马保护七路兵，不急于求成。' },
        { iccs: 'i9h9', comment: '黑方亮出左直车抢占要道。' },
        { iccs: 'a0b0', comment: '红方亮出左直车与之对峙。' },
        { iccs: 'c9e7', comment: '黑方飞三象巩固中路。' },
        { iccs: 'h0g2', comment: '红方再跳右马，双正马布局工整。' },
        { iccs: 'd9e8', comment: '黑方补士，进一步加厚九宫防守。' },
        { iccs: 'h2h4', comment: '红方升右炮巡河，准备平炮打卒或兑子。' },
        { iccs: 'h7i7', comment: '黑方平边炮，为右翼车马腾挪出路。' }
      ]
    },
    {
      id: 'opening-feixiang-guogongpao',
      title: '飞相局对过宫炮',
      category: 'opening',
      categoryLabel: '名局布局',
      description: '稳健含蓄的内功型布局，重在子力协调与中局运筹帷幄。',
      fen: INITIAL_FEN,
      moves: [
        { iccs: 'g0e2', comment: '红方飞相局开局，先固中路再图后发制人。' },
        { iccs: 'b7f7', comment: '黑方走过宫炮，调集双炮至同侧配合强袭。' },
        { iccs: 'b0c2', comment: '红方跳左马，加强中路控制。' },
        { iccs: 'b9c7', comment: '黑方跃起左马，准备出动左直车。' },
        { iccs: 'a0b0', comment: '红方出左直车抢占八路要道。' },
        { iccs: 'h9g7', comment: '黑方起右马，构成稳健双正马。' },
        { iccs: 'c3c4', comment: '红方挺七路兵，疏通马路。' },
        { iccs: 'a9b9', comment: '黑方出右直车，与红车隔河相望。' },
        { iccs: 'h2f2', comment: '红方平仕角炮，与飞相呼应准备发力左翼。' },
        { iccs: 'f9e8', comment: '黑方补右士护宫。' },
        { iccs: 'h0g2', comment: '红方右马出动，全盘子力协调顺畅。' },
        { iccs: 'i9h9', comment: '黑方左直车出动，双方正式进入中局较量。' }
      ]
    },
    {
      id: 'mate-mahoupao',
      title: '马后炮绝杀',
      category: 'endgame',
      categoryLabel: '杀法残局',
      description: '经典“马后炮”杀法：红车逼将入中，红马跃入中路垫作炮架，一举绝杀。',
      fen: '3k5/1R7/9/p1N6/9/9/4C4/9/9/5K3 w - - 0 1',
      moves: [
        { iccs: 'b8d8', comment: '红车平六将军，因有七路马暗护，黑将不能吃车。' },
        { iccs: 'd9e9', comment: '黑将无奈只能平中躲避。' },
        { iccs: 'c6e7', comment: '红马跃入五路充当炮架，封死黑将左右出路，构成标准“马后炮”绝杀！' }
      ]
    },
    {
      id: 'mate-wocaoma',
      title: '借帅车马绝杀',
      category: 'endgame',
      categoryLabel: '杀法残局',
      description: '马、车、帅三子精妙配合：红马跃至宫顶线将军，巧借红帅照面封锁中路，底车顺势平线绝杀。',
      fen: '5k3/9/5c2R/9/3N5/9/9/9/9/4K4 w - - 0 1',
      moves: [
        { iccs: 'd5e7', comment: '红马跃至黑方宫顶线将军，巧借红帅在五路照面，封死黑将平中退路。' },
        { iccs: 'f9f8', comment: '黑将无路可平，且黑炮无法解围，只能被迫进一。' },
        { iccs: 'i7i8', comment: '红车顺势进一平线将军，黑将进退两难，一举绝杀！' }
      ]
    },
    {
      id: 'mate-chongpao',
      title: '弃车重炮绝杀',
      category: 'endgame',
      categoryLabel: '杀法残局',
      description: '弃车引离黑将至炮火轴线，随即双炮重叠于中路形成无解重炮杀局。',
      fen: '3aka3/3R1n3/9/9/9/1C7/4C4/9/3R5/5K3 w - - 0 1',
      moves: [
        { iccs: 'd8e8', comment: '红车毅然平五弃车将军！黑双士因身后暗伏中炮而不敢吃车。' },
        { iccs: 'e9e8', comment: '黑将迫不得已亲自吃车，落入中路重炮射程。' },
        { iccs: 'b4e4', comment: '红八路炮平五成“重炮”！前炮为架、后炮发威，另有底车守肋，绝杀！' }
      ]
    },
    {
      id: 'mate-shuangchecuo',
      title: '双车错绝杀',
      category: 'endgame',
      categoryLabel: '杀法残局',
      description: '象棋最经典的“双车错”杀法：双车交替在相邻横线叫将，如阶梯般将黑将逼入死角。',
      fen: '4k4/9/7R1/8R/9/9/9/9/9/5K3 w - - 0 1',
      moves: [
        { iccs: 'i6i9', comment: '红底车直插九宫底线将军，迫使黑将上浮。' },
        { iccs: 'e9e8', comment: '黑将被迫进一。' },
        { iccs: 'h7h8', comment: '二车顺势进一占据八线将军，封死黑将退回底线之路。' },
        { iccs: 'e8e7', comment: '黑将被迫再进一步至宫顶线。' },
        { iccs: 'i9i7', comment: '原底车退二追击宫顶线，两车上下交错封锁，完美实现“双车错”绝杀！' }
      ]
    }
  ];

  function getSavedManuals() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveUserManual(manual) {
    const list = getSavedManuals();
    const record = {
      id: manual.id || `user-${Date.now()}`,
      title: (manual.title || '自定义对局谱').trim(),
      category: 'user',
      categoryLabel: '我的棋谱',
      description: manual.description || `保存于 ${new Date().toLocaleDateString()}`,
      fen: manual.fen || INITIAL_FEN,
      moves: Array.isArray(manual.moves) ? manual.moves : [],
      createdAt: Date.now()
    };
    const filtered = list.filter((item) => item.id !== record.id);
    filtered.unshift(record);
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    } catch (e) {}
    return record;
  }

  function deleteUserManual(id) {
    const list = getSavedManuals().filter((m) => m.id !== id);
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
    return list;
  }

  function getAllManuals() {
    return [...BUILTIN_MANUALS, ...getSavedManuals()];
  }

  function getManualById(id) {
    return getAllManuals().find((m) => m.id === id) || BUILTIN_MANUALS[0];
  }

  Xiangqi.Manuals = {
    BUILTIN_MANUALS,
    getSavedManuals,
    saveUserManual,
    deleteUserManual,
    getAllManuals,
    getManualById
  };
})(window);
