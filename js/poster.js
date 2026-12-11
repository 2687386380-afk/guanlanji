/* ============================================================
   Guanlan Pop Lab — canvas poster engine
   1080×1440 cognition report + 1080×1350 zine card
   Pure vanilla, no external fonts or images.
   ============================================================ */
(function () {
  'use strict';

  /* 宣纸重彩青绿 + 浓墨线框 + 朱砂落款 */
  var INK = '#14191D';      /* 徽墨松烟 */
  var CREAM = '#F3ECE0';    /* 温润古宣 */
  var PAPER = '#FAF6EC';    /* 素宣 */
  var PALETTE = {
    cobalt: '#174E7C',      /* 石青 */
    lemon: '#D49623',       /* 泥金 */
    coral: '#C63B27',       /* 朱砂 */
    mint: '#1B6F5C',        /* 石绿 */
    violet: '#633A8E'       /* 紫矿 */
  };

  var FONT_DISPLAY = '"Arial Black","Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif';
  var FONT_BODY = '"Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif';
  var FONT_MONO = 'Consolas,"Courier New","PingFang SC",monospace';

  var ISSUE_SHORT = 'VOL. 01';
  var ISSUE_LONG = 'VOL. 01 · GUANLAN POP LAB';
  var SITE = 'GUANLANJI.CN';

  var ZINE = {
    cobalt: { bg: '#174E7C', fg: '#FAF6EC', accent: '#D49623', accentFg: '#14191D' },
    lemon: { bg: '#D49623', fg: '#14191D', accent: '#C63B27', accentFg: '#FAF6EC' },
    coral: { bg: '#C63B27', fg: '#FAF6EC', accent: '#D49623', accentFg: '#14191D' },
    mint: { bg: '#1B6F5C', fg: '#FAF6EC', accent: '#D49623', accentFg: '#14191D' }
  };

  function makeCanvas(w, h) {
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  function setFont(ctx, size, weight, family) {
    ctx.font = String(weight || 400) + ' ' + Math.round(size) + 'px ' + (family || FONT_BODY);
  }

  function fitFont(ctx, text, maxWidth, size, weight, family) {
    var s = size;
    while (s > 10) {
      setFont(ctx, s, weight, family);
      if (ctx.measureText(text).width <= maxWidth) break;
      s -= 2;
    }
    return s;
  }

  function pathRound(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, radius);
      return;
    }
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function box(ctx, x, y, w, h, fill, opts) {
    var o = opts || {};
    var r = o.r === undefined ? 16 : o.r;
    var lw = o.lw === undefined ? 6 : o.lw;
    var shadow = o.shadow === undefined ? 8 : o.shadow;
    var shadowColor = o.shadowColor || INK;
    ctx.save();
    if (shadow) {
      ctx.fillStyle = shadowColor;
      pathRound(ctx, x + shadow, y + shadow, w, h, r);
      ctx.fill();
    }
    ctx.fillStyle = fill;
    pathRound(ctx, x, y, w, h, r);
    ctx.fill();
    if (lw) {
      ctx.strokeStyle = o.stroke || INK;
      ctx.lineWidth = lw;
      pathRound(ctx, x, y, w, h, r);
      ctx.stroke();
    }
    ctx.restore();
  }

  function dashedBox(ctx, x, y, w, h, fill, stroke, lw) {
    ctx.save();
    ctx.fillStyle = fill;
    pathRound(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.setLineDash([10, 7]);
    ctx.strokeStyle = stroke || INK;
    ctx.lineWidth = lw || 4;
    pathRound(ctx, x, y, w, h, 16);
    ctx.stroke();
    ctx.restore();
  }

  function halftone(ctx, w, h, color, step, radius, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    for (var y = step / 2; y < h; y += step) {
      for (var x = step / 2; x < w; x += step) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* radial halftone burst: dots shrink with distance from the centre */
  function halftoneBurst(ctx, cx, cy, radius, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.5 : alpha;
    ctx.fillStyle = color;
    var step = Math.max(12, Math.round(radius / 8));
    for (var y = -radius; y <= radius; y += step) {
      for (var x = -radius; x <= radius; x += step) {
        var dist = Math.sqrt(x * x + y * y);
        if (dist > radius) continue;
        var dot = Math.max(0.8, (1 - dist / radius) * step * 0.42);
        ctx.beginPath();
        ctx.arc(cx + x, cy + y, dot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function tokenize(text) {
    var re = /[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]|[A-Za-z0-9]+(?:['’.\-][A-Za-z0-9]+)*|\s+|./g;
    return String(text || '').match(re) || [];
  }

  function wrapLines(ctx, text, maxWidth) {
    var tokens = tokenize(text);
    var lines = [];
    var line = '';
    for (var i = 0; i < tokens.length; i += 1) {
      var token = tokens[i];
      if (/^\s+$/.test(token) && line === '') continue;
      var test = line + token;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
        continue;
      }
      if (line.trim()) {
        var close = /^[\u3001\u3002\uff0c\uff01\uff1f\uff1b\uff1a\u300d\u300f\uff09\u2019\u201d\u2026\u2014]$/;
        if (close.test(token)) {
          /* kinsoku: closing punctuation may not start a new line */
          lines.push(line.trimEnd() + token);
          line = '';
        } else {
          lines.push(line.trimEnd());
          line = /^\s+$/.test(token) ? '' : token;
        }
      } else {
        var chunk = '';
        var chars = Array.from(token);
        for (var j = 0; j < chars.length; j += 1) {
          if (ctx.measureText(chunk + chars[j]).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = chars[j];
          } else {
            chunk += chars[j];
          }
        }
        line = chunk;
      }
      if (ctx.measureText(line).width > maxWidth) {
        lines.push(line);
        line = '';
      }
    }
    if (line.trim()) lines.push(line.trimEnd());
    return lines;
  }

  /* pick the largest font size whose wrapped text fits maxLines without ellipsis */
  function layoutText(ctx, text, maxWidth, maxLines, sizes, weight, family, ratio) {
    var k = ratio || 1.32;
    for (var i = 0; i < sizes.length; i += 1) {
      var size = sizes[i];
      setFont(ctx, size, weight, family);
      var lines = wrapLines(ctx, text, maxWidth);
      if (lines.length <= maxLines) {
        return { size: size, lines: lines, lineHeight: Math.round(size * k), truncated: false };
      }
    }
    var fallback = sizes[sizes.length - 1];
    setFont(ctx, fallback, weight, family);
    var all = wrapLines(ctx, text, maxWidth);
    var shown = all.slice(0, maxLines);
    var last = shown[shown.length - 1] || '';
    while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) {
      last = last.slice(0, -1);
    }
    shown[shown.length - 1] = last.trimEnd() + '…';
    return { size: fallback, lines: shown, lineHeight: Math.round(fallback * k), truncated: true };
  }

  function drawLines(ctx, lines, x, y, lineHeight, opts) {
    var o = opts || {};
    setFont(ctx, o.size || 28, o.weight || 400, o.family || FONT_BODY);
    ctx.fillStyle = o.color || INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    for (var i = 0; i < lines.length; i += 1) {
      ctx.fillText(lines[i], x, y + i * lineHeight);
    }
    return lines.length * lineHeight;
  }

  function drawWrapped(ctx, text, x, y, maxWidth, lineHeight, opts) {
    var o = opts || {};
    var size = o.size || 28;
    var weight = o.weight || 400;
    var family = o.family || FONT_BODY;
    var color = o.color || INK;
    var maxLines = o.maxLines || 3;
    setFont(ctx, size, weight, family);
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    var lines = wrapLines(ctx, text, maxWidth);
    var shown = lines.slice(0, maxLines);
    if (lines.length > maxLines && shown.length) {
      var last = shown[shown.length - 1];
      while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) {
        last = last.slice(0, -1);
      }
      shown[shown.length - 1] = last + '…';
    }
    for (var i = 0; i < shown.length; i += 1) {
      ctx.fillText(shown[i], x, y + i * lineHeight);
    }
    return shown.length * lineHeight;
  }

  function drawStar(ctx, cx, cy, outer, inner, fill) {
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i < 8; i += 1) {
      var angle = -Math.PI / 2 + i * (Math.PI / 4);
      var r = i % 2 === 0 ? outer : inner;
      var px = cx + Math.cos(angle) * r;
      var py = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  function isCjkChar(ch) {
    var code = ch.charCodeAt(0);
    return code >= 0x3400 && code <= 0x9fff;
  }

  function sealLabel(copy, key) {
    if (!key || key === 'none') return '';
    var seals = copy.seal || {};
    return typeof seals[key] === 'string' ? seals[key] : '';
  }

  /* 双线朱砂方印：两字竖排 + 田字格；英文印文退化为单行落款 */
  function drawSquareSeal(ctx, cx, cy, size, text, opts) {
    var o = opts || {};
    var red = o.red || PALETTE.coral;
    var paper = o.paper || PAPER;
    var zhuwen = o.style !== 'baiwen';
    var label = String(text || '').trim();
    if (!label) return false;

    var chars = Array.from(label);
    var vertical = chars.length === 2 && isCjkChar(chars[0]) && isCjkChar(chars[1]);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.035);

    var half = size / 2;
    var radius = Math.max(4, size * 0.08);
    var inset = size * 0.115;

    /* 印面 */
    pathRound(ctx, -half, -half, size, size, radius);
    ctx.fillStyle = zhuwen ? paper : red;
    ctx.fill();

    /* 双线：外粗内细 */
    ctx.strokeStyle = red;
    ctx.lineWidth = Math.max(3, size * 0.07);
    pathRound(ctx, -half, -half, size, size, radius);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, size * 0.026);
    pathRound(ctx, -half + inset, -half + inset, size - inset * 2, size - inset * 2, Math.max(2, radius - inset * 0.4));
    ctx.stroke();

    /* 田字格 */
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(1, size * 0.02);
    ctx.beginPath();
    ctx.moveTo(0, -half + inset);
    ctx.lineTo(0, half - inset);
    ctx.moveTo(-half + inset, 0);
    ctx.lineTo(half - inset, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;

    /* 印文：先描一圈底色敲掉格线，再落字 */
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.fillStyle = zhuwen ? red : paper;
    ctx.strokeStyle = zhuwen ? paper : red;

    if (vertical) {
      var glyph = size * 0.34;
      setFont(ctx, glyph, 900, FONT_DISPLAY);
      ctx.lineWidth = Math.max(4, glyph * 0.16);
      var offset = size * 0.215;
      ctx.strokeText(chars[0], 0, -offset);
      ctx.fillText(chars[0], 0, -offset);
      ctx.strokeText(chars[1], 0, offset);
      ctx.fillText(chars[1], 0, offset);
    } else {
      var fitted = fitFont(ctx, label, size * 0.7, size * 0.2, 900, FONT_DISPLAY);
      setFont(ctx, fitted, 900, FONT_DISPLAY);
      ctx.lineWidth = Math.max(3, fitted * 0.14);
      ctx.strokeText(label, 0, 0);
      ctx.fillText(label, 0, 0);
    }

    ctx.restore();
    return true;
  }

  function drawBand(ctx, y, h, w, tagline) {
    ctx.fillStyle = INK;
    ctx.fillRect(0, y, w, h);
    ctx.save();
    ctx.textBaseline = 'middle';
    setFont(ctx, 16, 700, FONT_MONO);
    ctx.fillStyle = 'rgba(250,246,236,0.78)';
    ctx.textAlign = 'left';
    ctx.fillText(ISSUE_SHORT, 48, y + h / 2);
    ctx.textAlign = 'right';
    ctx.fillText(SITE, w - 48, y + h / 2);
    var size = fitFont(ctx, tagline, 600, 20, 700, FONT_MONO);
    setFont(ctx, size, 700, FONT_MONO);
    ctx.fillStyle = PAPER;
    ctx.textAlign = 'center';
    ctx.fillText(tagline, w / 2, y + h / 2);
    ctx.restore();
  }

  function getCopy(lang) {
    var dict = window.I18N || {};
    return dict[lang === 'en' ? 'en' : 'zh'] || dict.zh;
  }

  function formatDate(lang) {
    var d = new Date();
    try {
      return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'zh-CN', {
        year: 'numeric',
        month: lang === 'en' ? 'short' : 'long',
        day: 'numeric'
      }).format(d);
    } catch (err) {
      return d.toISOString().slice(0, 10);
    }
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  /* ---------- quadrant chart ---------- */
  function drawQuadrant(ctx, px, py, pw, ph, scoreX, scoreY, copy) {
    var padL = 66;
    var padR = 28;
    var padT = 34;
    var padB = 54;
    var x0 = px + padL;
    var y0 = py + padT;
    var w = pw - padL - padR;
    var h = ph - padT - padB;

    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = PALETTE.lemon;
    ctx.fillRect(x0, y0, w / 2, h / 2);
    ctx.fillStyle = PALETTE.mint;
    ctx.fillRect(x0 + w / 2, y0, w / 2, h / 2);
    ctx.fillStyle = PALETTE.cobalt;
    ctx.fillRect(x0, y0 + h / 2, w / 2, h / 2);
    ctx.fillStyle = PALETTE.violet;
    ctx.fillRect(x0 + w / 2, y0 + h / 2, w / 2, h / 2);
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = 'rgba(20,25,29,0.22)';
    ctx.lineWidth = 1.5;
    for (var i = 1; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x0, y0 + (h / 4) * i);
      ctx.lineTo(x0 + w, y0 + (h / 4) * i);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x0 + (w / 4) * i, y0);
      ctx.lineTo(x0 + (w / 4) * i, y0 + h);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x0, y0 - 8);
    ctx.lineTo(x0, y0 + h + 8);
    ctx.moveTo(x0 - 8, y0 + h);
    ctx.lineTo(x0 + w + 8, y0 + h);
    ctx.stroke();
    ctx.restore();

    setFont(ctx, 11, 700, FONT_MONO);
    ctx.fillStyle = 'rgba(20,25,29,0.7)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.calibration.quad.tl, x0 + 8, y0 + 8);
    ctx.textAlign = 'right';
    ctx.fillText(copy.calibration.quad.tr, x0 + w - 8, y0 + 8);
    ctx.textAlign = 'left';
    ctx.fillText(copy.calibration.quad.bl, x0 + 8, y0 + h - 22);
    ctx.textAlign = 'right';
    ctx.fillText(copy.calibration.quad.br, x0 + w - 8, y0 + h - 22);

    setFont(ctx, 14, 700, FONT_MONO);
    ctx.fillStyle = 'rgba(20,25,29,0.7)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('0', x0 - 4, y0 + h + 8);
    ctx.fillText('0', x0 - 14, y0 + h + 8);
    ctx.textAlign = 'right';
    ctx.fillText('100', x0 + w + 4, y0 + h + 8);
    ctx.textAlign = 'left';
    ctx.fillText('100', x0 - 30, y0 - 20);

    setFont(ctx, 17, 900, FONT_DISPLAY);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.poster.axisX, x0 + w / 2, y0 + h + 26);
    ctx.save();
    ctx.translate(px + 22, y0 + h / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(copy.poster.axisY, 0, 0);
    ctx.restore();

    var dx = x0 + (clamp(scoreX, 0, 100) / 100) * w;
    var dy = y0 + (1 - clamp(scoreY, 0, 100) / 100) * h;
    ctx.save();
    ctx.strokeStyle = 'rgba(20,25,29,0.7)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.moveTo(x0, dy);
    ctx.lineTo(dx, dy);
    ctx.moveTo(dx, y0 + h);
    ctx.lineTo(dx, dy);
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(dx + 4, dy + 4, 15, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dx, dy, 15, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.lemon;
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.save();
    var tagW = 74;
    var tagH = 28;
    var tx = dx + 20;
    if (tx + tagW > px + pw - 12) tx = dx - 20 - tagW;
    var ty = dy - 44;
    if (ty < py + 12) ty = dy + 20;
    ctx.fillStyle = PAPER;
    pathRound(ctx, tx, ty, tagW, tagH, 8);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    pathRound(ctx, tx, ty, tagW, tagH, 8);
    ctx.stroke();
    setFont(ctx, 11, 800, FONT_MONO);
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(copy.poster.you, tx + tagW / 2, ty + tagH / 2 + 1);
    ctx.restore();
  }

  function drawScoreCard(ctx, x, y, w, h, fill, ink, label, value, barColor) {
    box(ctx, x, y, w, h, fill, { r: 16, lw: 5, shadow: 7 });
    ctx.save();
    setFont(ctx, 17, 700, FONT_MONO);
    ctx.fillStyle = ink;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label.toUpperCase(), x + 24, y + 20);
    setFont(ctx, 54, 900, FONT_DISPLAY);
    ctx.fillStyle = ink;
    ctx.fillText(value + '%', x + 22, y + 44);
    var railW = w - 48;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillStyle = PAPER;
    ctx.fillRect(x + 24, y + h - 26, railW, 10);
    ctx.strokeRect(x + 24, y + h - 26, railW, 10);
    ctx.fillStyle = barColor;
    ctx.fillRect(x + 24, y + h - 26, railW * clamp(value, 0, 100) / 100, 10);
    ctx.restore();
  }

  /* stack blocks of wrapped text into a fixed region, shrinking the type until it fits */
  function stackBlocks(ctx, texts, maxWidth, sizes, weight, family, ratio, opts) {
    var o = opts || {};
    var maxLines = o.maxLines || 3;
    var headroom = o.headroom === undefined ? 0 : o.headroom;
    var padding = o.padding === undefined ? 0 : o.padding;
    var minHeight = o.minHeight === undefined ? 0 : o.minHeight;
    var gap = o.gap || 0;
    var available = o.available || 0;

    for (var s = 0; s < sizes.length; s += 1) {
      var size = sizes[s];
      var lineHeight = Math.round(size * (ratio || 1.3));
      var blocks = [];
      var total = gap * Math.max(0, texts.length - 1);
      var fits = true;

      for (var i = 0; i < texts.length; i += 1) {
        setFont(ctx, size, weight, family);
        var lines = wrapLines(ctx, texts[i], maxWidth);
        if (lines.length > maxLines) {
          fits = false;
          break;
        }
        var height = Math.max(minHeight, headroom + lines.length * lineHeight + padding);
        blocks.push({ lines: lines, height: height });
        total += height;
      }

      if (fits && total <= available) {
        return { size: size, lineHeight: lineHeight, blocks: blocks, total: total, truncated: false };
      }
    }

    var fallbackSize = sizes[sizes.length - 1];
    var fallbackLineHeight = Math.round(fallbackSize * (ratio || 1.3));
    var fallbackBlocks = [];
    var fallbackTotal = gap * Math.max(0, texts.length - 1);
    for (var f = 0; f < texts.length; f += 1) {
      var layout = layoutText(ctx, texts[f], maxWidth, maxLines, [fallbackSize], weight, family, ratio);
      var fallbackHeight = Math.max(minHeight, headroom + layout.lines.length * fallbackLineHeight + padding);
      fallbackBlocks.push({ lines: layout.lines, height: fallbackHeight });
      fallbackTotal += fallbackHeight;
    }
    return {
      size: fallbackSize,
      lineHeight: fallbackLineHeight,
      blocks: fallbackBlocks,
      total: fallbackTotal,
      truncated: true
    };
  }

  /* ---------- public: cognition report ---------- */
  function cognitionReport(opts) {
    var o = opts || {};
    var lang = o.lang === 'en' ? 'en' : 'zh';
    var copy = getCopy(lang);
    var personaKey = copy.calibration.personas[o.personaKey] ? o.personaKey : 'pilot';
    var persona = copy.calibration.personas[personaKey];
    var scoreX = Math.round(clamp(Number(o.x) || 0, 0, 100));
    var scoreY = Math.round(clamp(Number(o.y) || 0, 0, 100));
    var W = 1080;
    var H = 1440;
    var canvas = makeCanvas(W, H);
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = CREAM;
    ctx.fillRect(0, 0, W, H);
    halftone(ctx, W, H, PALETTE.cobalt, 28, 2, 0.06);

    /* header */
    box(ctx, 56, 40, 968, 216, PALETTE.cobalt, { r: 20, lw: 8, shadow: 12 });
    ctx.save();
    setFont(ctx, 19, 700, FONT_MONO);
    ctx.fillStyle = 'rgba(250,246,236,0.82)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.poster.eyebrow, 100, 74);
    ctx.textAlign = 'right';
    ctx.fillText(ISSUE_SHORT, 980, 74);
    ctx.textAlign = 'left';
    setFont(ctx, fitFont(ctx, copy.poster.title, 690, 56, 900, FONT_DISPLAY), 900, FONT_DISPLAY);
    ctx.fillStyle = CREAM;
    ctx.fillText(copy.poster.title, 98, 112);
    drawWrapped(ctx, copy.poster.sub, 100, 186, 690, 28, {
      size: 23,
      weight: 500,
      color: 'rgba(250,246,236,0.86)',
      maxLines: 1
    });
    ctx.restore();

    /* header seal */
    ctx.save();
    ctx.translate(926, 152);
    box(ctx, -66, -56, 132, 112, PALETTE.coral, { r: 10, lw: 5, shadow: 6 });
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    setFont(ctx, 34, 900, FONT_DISPLAY);
    ctx.fillStyle = PAPER;
    ctx.fillText(copy.poster.seal, 0, -10);
    setFont(ctx, 13, 700, FONT_MONO);
    ctx.fillText(ISSUE_SHORT, 0, 28);
    ctx.restore();

    halftoneBurst(ctx, 1000, 300, 116, PALETTE.lemon, 0.5);
    drawStar(ctx, 992, 296, 38, 12, PALETTE.lemon);

    /* persona */
    setFont(ctx, 20, 700, FONT_MONO);
    ctx.fillStyle = 'rgba(20,25,29,0.7)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.calibration.resultKicker, 74, 288);

    var nameSize = fitFont(ctx, persona.name, 900, 86, 900, FONT_DISPLAY);
    setFont(ctx, nameSize, 900, FONT_DISPLAY);
    var nameW = Math.min(936, ctx.measureText(persona.name).width + 40);
    box(ctx, 66, 314, nameW, 100, PALETTE.lemon, { r: 12, lw: 5, shadow: 8 });
    setFont(ctx, nameSize, 900, FONT_DISPLAY);
    ctx.fillStyle = INK;
    ctx.textBaseline = 'top';
    ctx.fillText(persona.name, 84, 314 + (100 - nameSize) / 2 - 2);

    drawWrapped(ctx, persona.tag, 76, 434, 880, 32, {
      size: 26,
      weight: 700,
      color: 'rgba(20,25,29,0.78)',
      maxLines: 2
    });

    /* chart */
    box(ctx, 72, 536, 500, 420, PAPER, { r: 16, lw: 5, shadow: 8 });
    drawQuadrant(ctx, 72, 536, 500, 420, scoreX, scoreY, copy);

    /* scores */
    drawScoreCard(ctx, 604, 536, 404, 132, PALETTE.mint, PAPER, copy.poster.scoreInd, scoreX, PALETTE.cobalt);
    drawScoreCard(ctx, 604, 682, 404, 132, PALETTE.lemon, INK, copy.poster.scoreLev, scoreY, PALETTE.violet);

    dashedBox(ctx, 604, 828, 404, 128, PAPER, INK, 4);
    ctx.save();
    setFont(ctx, 17, 700, FONT_MONO);
    ctx.fillStyle = 'rgba(20,25,29,0.7)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.poster.date.toUpperCase(), 628, 852);
    setFont(ctx, 26, 900, FONT_DISPLAY);
    ctx.fillStyle = INK;
    ctx.fillText(formatDate(lang), 628, 882);
    setFont(ctx, 15, 700, FONT_MONO);
    ctx.fillStyle = PALETTE.cobalt;
    ctx.fillText(ISSUE_LONG, 628, 922);
    ctx.restore();

    halftoneBurst(ctx, 958, 1312, 84, PALETTE.mint, 0.55);

    /* prescriptions */
    ctx.save();
    ctx.fillStyle = PALETTE.coral;
    ctx.fillRect(72, 998, 16, 16);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(72, 998, 16, 16);
    setFont(ctx, 30, 900, FONT_DISPLAY);
    ctx.fillStyle = INK;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.calibration.prescriptionsTitle, 100, 988);
    ctx.restore();

    var rows = Array.isArray(persona.r) ? persona.r.slice(0, 3) : [];
    var rxTop = 1046;
    var rxBottom = 1306;
    var stack = stackBlocks(ctx, rows, 748, [24, 22, 20, 18, 16], 500, FONT_BODY, 1.3, {
      maxLines: 3,
      minHeight: 44,
      gap: 16,
      available: rxBottom - rxTop
    });

    var ry = rxTop;
    for (var i = 0; i < stack.blocks.length; i += 1) {
      var block = stack.blocks[i];
      ctx.save();
      ctx.beginPath();
      ctx.arc(96, ry + 18, 18, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.lemon;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.stroke();
      setFont(ctx, 14, 900, FONT_DISPLAY);
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 96, ry + 19);
      ctx.restore();
      drawLines(ctx, block.lines, 130, ry, stack.lineHeight, {
        size: stack.size,
        weight: 500,
        color: 'rgba(20,25,29,0.88)'
      });
      ry += block.height + 16;
    }

    /* date + seal */
    setFont(ctx, 18, 700, FONT_MONO);
    ctx.fillStyle = 'rgba(20,25,29,0.7)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.poster.date + ' · ' + formatDate(lang), 74, 1330);
    drawSquareSeal(ctx, 958, 1312, 96, sealLabel(copy, 'mingbian'), { style: 'baiwen' });

    /* footer band */
    drawBand(ctx, 1372, 68, W, copy.poster.line);

    /* poster frame */
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.strokeRect(16, 16, W - 32, H - 32);

    return canvas;
  }

  /* ---------- public: zine card ---------- */
  function zineCard(opts) {
    var o = opts || {};
    var lang = o.lang === 'en' ? 'en' : 'zh';
    var copy = getCopy(lang);
    var tplKey = ZINE[o.tpl] ? o.tpl : 'cobalt';
    var tpl = ZINE[tplKey];
    var W = 1080;
    var H = 1350;
    var canvas = makeCanvas(W, H);
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = tpl.bg;
    ctx.fillRect(0, 0, W, H);
    halftone(ctx, W, H, INK, 26, 2, 0.06);

    /* frame */
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    /* top meta */
    ctx.save();
    setFont(ctx, 20, 700, FONT_MONO);
    ctx.fillStyle = tpl.fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.forge.cardKicker, 56, 62);
    ctx.textAlign = 'right';
    ctx.fillText(ISSUE_SHORT + ' · ' + copy.forge.index, W - 56, 62);
    ctx.restore();

    /* concept */
    var concept = String(o.concept || '').trim() || copy.forge.cardEmptyConcept;
    var conceptLayout = layoutText(ctx, concept, 960, 3, [76, 68, 60, 52, 46, 40], 900, FONT_DISPLAY, 1.08);
    drawLines(ctx, conceptLayout.lines, 56, 124, conceptLayout.lineHeight, {
      size: conceptLayout.size,
      weight: 900,
      family: FONT_DISPLAY,
      color: tpl.fg
    });
    var conceptEnd = 124 + conceptLayout.lines.length * conceptLayout.lineHeight;

    /* accent underline */
    ctx.save();
    ctx.translate(66, Math.min(conceptEnd + 8, 380));
    ctx.rotate(-0.015);
    box(ctx, 0, 0, 236, 16, tpl.accent, { r: 4, lw: 4, shadow: 4 });
    ctx.restore();

    /* divider */
    ctx.save();
    ctx.strokeStyle = tpl.fg;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(56, 404);
    ctx.lineTo(W - 56, 404);
    ctx.stroke();
    ctx.restore();

    if (conceptLayout.lines.length < 3) {
      drawStar(ctx, 990, 330, 34, 11, tpl.accent);
    }

    /* three knowledge panels — heights follow the text, type shrinks before it truncates */
    var panelX = 54;
    var panelW = 972;
    var gap = 18;
    var startY = 434;
    var endY = 1100;
    var blockTitles = [copy.forge.cardIntuition, copy.forge.cardExample, copy.forge.cardCounter];
    var blockTexts = [
      String(o.intuition || '').trim() || copy.forge.cardEmpty,
      String(o.example || '').trim() || copy.forge.cardEmpty,
      String(o.counter || '').trim() || copy.forge.cardEmpty
    ];
    var blockAccents = [PALETTE.cobalt, PALETTE.mint, PALETTE.coral];

    var stack = stackBlocks(ctx, blockTexts, panelW - 110, [28, 26, 24, 22, 20, 18], 500, FONT_BODY, 1.3, {
      maxLines: 3,
      headroom: 84,
      padding: 20,
      minHeight: 150,
      gap: gap,
      available: endY - startY - gap * 2
    });

    var slack = Math.max(0, endY - startY - gap * 2 - stack.total);
    var extra = stack.blocks.length ? Math.floor(slack / stack.blocks.length) : 0;

    var py = startY;
    for (var b = 0; b < stack.blocks.length; b += 1) {
      var block = stack.blocks[b];
      var panelH = block.height + extra;
      box(ctx, panelX, py, panelW, panelH, PAPER, { r: 16, lw: 5, shadow: 8 });
      ctx.save();
      ctx.fillStyle = blockAccents[b];
      ctx.fillRect(panelX + 16, py + 16, 10, panelH - 32);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(panelX + 16, py + 16, 10, panelH - 32);

      ctx.beginPath();
      ctx.arc(panelX + 64, py + 48, 23, 0, Math.PI * 2);
      ctx.fillStyle = tpl.accent;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.stroke();
      setFont(ctx, 13, 900, FONT_DISPLAY);
      ctx.fillStyle = tpl.accentFg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('0' + (b + 1), panelX + 64, py + 49);

      setFont(ctx, 18, 700, FONT_MONO);
      ctx.fillStyle = INK;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(blockTitles[b].toUpperCase(), panelX + 100, py + 38);

      drawLines(ctx, block.lines, panelX + 56, py + 84, stack.lineHeight, {
        size: stack.size,
        weight: 500,
        color: INK
      });
      ctx.restore();
      py += panelH + gap;
    }

    /* footer */
    halftoneBurst(ctx, 922, 1200, 96, tpl.accent, 0.45);
    ctx.save();
    ctx.strokeStyle = tpl.fg;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(56, 1132);
    ctx.lineTo(W - 56, 1132);
    ctx.stroke();

    setFont(ctx, 30, 900, FONT_DISPLAY);
    ctx.fillStyle = tpl.fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(copy.brand.name + ' · GUANLAN POP LAB', 56, 1152);
    setFont(ctx, 20, 500, FONT_BODY);
    ctx.fillStyle = tpl.fg;
    ctx.globalAlpha = 0.8;
    ctx.fillText(copy.footer.tagline, 56, 1196);
    setFont(ctx, 18, 700, FONT_MONO);
    ctx.globalAlpha = 0.66;
    ctx.fillText(formatDate(lang) + ' · guanlanji.cn', 56, 1234);
    ctx.restore();

    halftoneBurst(ctx, 922, 1200, 96, tpl.accent, 0.45);
    drawSquareSeal(ctx, 922, 1200, 112, sealLabel(copy, o.seal), { style: 'zhuwen' });
    /* bottom band */
    drawBand(ctx, 1290, 60, W, copy.poster.line);

    return canvas;
  }

  /* ---------- download ---------- */
  function download(canvas, filename) {
    return new Promise(function (resolve) {
      function saveUrl(url, revoke) {
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        if (revoke) {
          setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        }
        resolve(true);
      }
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob(function (blob) {
          if (blob) saveUrl(URL.createObjectURL(blob), true);
          else saveUrl(canvas.toDataURL('image/png'), false);
        }, 'image/png');
      } else {
        saveUrl(canvas.toDataURL('image/png'), false);
      }
    });
  }

  window.PopPoster = {
    cognitionReport: cognitionReport,
    zineCard: zineCard,
    download: download
  };
})();
