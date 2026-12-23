(() => {
  'use strict';
  const colors = {
    '#': '#0b1026', n: '#121936', h: '#1c2649', m: '#334478', l: '#5362ac', v: '#8e93ed',
    t: '#135670', c: '#12889c', C: '#26dfde', T: '#5cffff', M: '#b4fffd',
    s: '#cb7152', f: '#ffbd82', p: '#ffdcaa', r: '#fa9066', e: '#161533', q: '#345c88', w: '#fff9ed',
    Y: '#ffe498', y: '#ffb737', o: '#fc811b', O: '#dc4d0e', a: '#923222', A: '#4c2436',
    B: '#18213e', d: '#29385a', D: '#475679', k: '#aab6c9', b: '#3b2b3d', i: '#78504b', I: '#bd7951'
  };

  // The three stitched views share the same palette. The right profile is reflected for left.
  const face = [
    '.......###..##......',
    '.....##mmh##m#......',
    '....#mhmmmmmhh##....',
    '..##hmmlvlmmmmmh#...',
    '..#hmllmmmmllmmhh#..',
    '.#hmmmmhmmhmmmhmh#..',
    '.#hmmhhmhhhmhhmmhh#.',
    '.#hhhmmhhshhhsmmhh#.',
    '.#chhhhsffs#hsshhc#.',
    '#Cthhss##ffff##shht#',
    '#MthsffewffffewffhC#',
    '#cthsffeqffffeqffhC#',
    '.##hssfrfffffrffsh#.',
    '...##ssfppsspffss#..',
    '.....##ssffffss##...',
    '.......########.....'
  ];
  const nape = [
    '......##..###.......',
    '......#m##hmm##.....',
    '....##hhmmmmmhmm#...',
    '...#hmmmmmmlvlmmh#..',
    '..#hmmllmmmmmmmlhh#.',
    '..#hmlmmmmmmmmmmmh#.',
    '.#hmmmmmhmhmmmmhmh#.',
    '.#hmmmmhmmmhmmmmhh#.',
    '.#chhhhmmmhhmmmhhc#.',
    '#tchhmhmmhhhhhmhhcC#',
    '#tChhhmmhhhhmhmmhcM#',
    '#tcnhhhhhmmhhhhhncc#',
    '.##nhhnnhhhhnnhhn##.',
    '...#nnnhhnnhhnnn#...',
    '....#n##nnnn##n#....',
    '.....#..####..#.....'
  ];
  const profile = [
    '.......###...##.....',
    '....###mmm###m#.....',
    '...#hhmmmmmmmhh##...',
    '..#hmmmmmlllmmlmh#..',
    '.#hhmmmlvmmlmmmmhh#.',
    '.#hmmmmmmmmhmmmhmh#.',
    '#hmmhmhmmhmmhmmhmm#.',
    '#hmhhhmhmmhhhhhshh#.',
    '#hhhhh###hhhssssf#..',
    '#hhhn#tCt#hsff##f#..',
    '#hhnh#CMt#hsffewf#..',
    '.#hhh#CTc#hsffeqff#.',
    '.#nnhh#c#hsfffrff#..',
    '.#nnnnhhhssfpppff#..',
    '..##n#n#sssssfff#...',
    '....#.#.########....'
  ];

  const uniform = [
    '..##########..',
    '.#YooooooYYo#.',
    '#YBoabsssaoBY#',
    '#oBAOrnnrOABo#',
    '#oBAoABBAoABO#',
    '.#BAyoBBoccc#.',
    '.#AAooBBowww#.',
    '.#YoooBBowtm#.',
    '.#yoOoBBOooO#.',
    '.#oaOoBBOOaA#.',
    '.#OoOOkkOOOA#.',
    '.#AaaABBaaaA#.',
    '..##########..'
  ];
  const backpack = [
    '..##########..',
    '.#YooOOOOooY#.',
    '#YyoaaaaaaooY#',
    '#oAB######BAo#',
    '#AB#cTMMTc#BA#',
    '#B#cCCCCCct#B#',
    '#B#CTCtCtCt#B#',
    '.##cccMMcct##.',
    '.##cttttttt##.',
    '.##tcCTCCtt##.',
    '.#A#cccccct#A#',
    '.#Aa#######aA#',
    '..##########..'
  ];
  const sideways = [
    '...#########..',
    '..#oYoOOOooY#.',
    '..#oOaaaabso#.',
    '.##BaAAAAABBY#',
    '#tT#ABBAAoBAo#',
    '#CCt#BBoooBoc#',
    '#CMc#OooooBww#',
    '#cct#OoOOoBwt#',
    '#Tct#aoaooBoO#',
    '#cct#OOoOBBOA#',
    '.###aOOOOkOOA#',
    '...#aaAAaBaa#.',
    '....########..'
  ];
  const sleeve = [
    '..###..',
    '.#Yyo#.',
    '.#yoo#.',
    '#YyoO#.',
    '#yoOO#.',
    '#oOoa#.',
    '#BBBA#.',
    '#sfps#.',
    '.#ss#..',
    '..##...'
  ];
  const reach = [
    '..###..',
    '.#Yyo#.',
    '.#yoO#.',
    '#YyoO#.',
    '#yoOO#.',
    '#oOaa#.',
    '#BBBA#.',
    '#wfps#.',
    '#fpfs#.',
    '.#ss#..',
    '..##...'
  ];
  const swing = [
    '..###..',
    '.#yoO#.',
    '.#oOO#.',
    '#ooOA#.',
    '#OAaA#.',
    '#BBBA#.',
    '#sss#..',
    '.###...'
  ];
  const sideArm = [
    '..###.....',
    '.#yYo#....',
    '#yoYo#....',
    '#yooOO#...',
    '.#yooO#...',
    '..#ooOO#..',
    '...#aBB##.',
    '....#Bfps#',
    '.....#ss#.',
    '......##..'
  ];

  const stand = [
    '.#BBBB#',
    '.#dDDB#',
    '.#dDDB#',
    '.#DDdB#',
    '.#BBBn#',
    '.#iIbB#',
    '#Iibbb#',
    '#bbbnB#',
    '#######'
  ];
  const stride = [
    '.#BBBB#',
    '.#dDDB#',
    '.#dDDB#',
    '.#DDdB#',
    '.#BBBn#',
    '#IBIiB#',
    '#iiibB#',
    '#bbbnB#',
    '#######'
  ];
  const lift = [
    '.#BBBB#',
    '.#dDdB#',
    '.#dddB#',
    '.#BBBn#',
    '.#ibbb#',
    '.#bbnn#',
    '.#####.'
  ];
  const sole = [
    '.#BBBB#',
    '.#dDdB#',
    '.#dddB#',
    '.#BBBn#',
    '.#ibbb#',
    '.#nBBn#',
    '.#nBBn#',
    '.#####.'
  ];
  const advance = [
    '#BBBB#.....',
    '#dDdBB#....',
    '.#dDddB#...',
    '..#dDDdB#..',
    '...#dBBBI#.',
    '....#bIiiI#',
    '.....#bibB#',
    '.....#bbn#.',
    '.....####..'
  ];
  const retreat = [
    '.....#BBBB#',
    '....#ddddB#',
    '...#dddddB#',
    '..#BbdddB#.',
    '.#biibdd#..',
    '#bbbibB#...',
    '#bnnnbb#...',
    '.######....'
  ];
  const profileBoot = [
    '#BBBB#..',
    '#dDdd#..',
    '#dDdd#..',
    '#ddBd#..',
    '#BBBB#..',
    '#iibb##.',
    '#bibiiI#',
    '#nbbbbb#',
    '########'
  ];

  // Combine the hand-pixelled cels once per pose. Runs stay in native pixel units.
  const frames = new Map();
  const shade = { Y: 'y', y: 'o', o: 'O', O: 'a', D: 'd', d: 'B', I: 'i', i: 'b', b: 'n' };
  function pose(view, step, bob, blink) {
    const key = [view, step, bob, blink].join('/');
    if (frames.has(key)) return frames.get(key);
    const cells = Array.from({ length: 33 }, () => Array(22).fill('.'));
    function draw(cel, x, y, flip = false, shaded = false) {
      cel.forEach((row, j) => {
        for (let i = 0; i < row.length; ++i) {
          let pixel = row[i];
          if (pixel === '.') continue;
          if (shaded) pixel = shade[pixel] || pixel;
          cells[j + y + 1][x + (flip ? row.length - 1 - i : i)] = pixel;
        }
      });
    }
    if (view === 'side') {
      if (step) {
        const leg = (forward, far) => draw(forward ? advance : retreat, forward ? 10 : 1, 23, false, far);
        leg(step < 0, true);
        leg(step > 0, false);
        draw(sideArm, step > 0 ? 11 : 1, 16 + bob, step < 0, true);
      } else {
        draw(profileBoot, 5, 23, false, true);
        draw(profileBoot, 10, 23);
      }
      draw(sideways, 4, 13 + bob);
      if (step) draw(sideArm, step > 0 ? 3 : 7, 16 + bob, step > 0);
      else draw(sleeve, 8, 16 + bob);
    } else {
      const back = view === 'up';
      for (const right of [false, true]) {
        const foot = right ? step : -step;
        const near = back ? -foot : foot;
        const boot = !foot ? stand : near > 0 ? stride : back ? sole : lift;
        draw(boot, (right ? 11 : 4) + (near > 0 ? (right ? 1 : -1) : 0), 23, right, near < 0);
        draw(!foot ? sleeve : near < 0 ? reach : swing, right ? 15 : 0, 16 + bob, right);
      }
      draw(back ? backpack : uniform, 4, 13 + bob);
    }
    draw(view === 'side' ? profile : view === 'down' ? face : nape, 1, bob);
    if (blink && view !== 'up') {
      for (const start of view === 'side' ? [15] : [8, 14]) {
        for (let i = start; i < start + 2; i++) {
          cells[11 + bob][i] = 'f';
          cells[12 + bob][i] = 'e';
        }
      }
    }
    const runs = [];
    cells.forEach((row, y) => {
      for (let x = 0; x < row.length;) {
        const cell = row[x];
        const first = x++;
        while (x < row.length && row[x] === cell) ++x;
        if (cell !== '.') runs.push([colors[cell], first - 11, y - 33, x - first]);
      }
    });
    frames.set(key, runs);
    return runs;
  }

  window.drawHero = function drawHero(ctx, x, y, dir, moving, timeMs) {
    const side = dir === 'left' || dir === 'right';
    const beat = Math.floor(timeMs / 110) % 4;
    const step = moving ? [1, 0, -1, 0][beat] : 0;
    const bob = moving ? (step ? 0 : -1) : (timeMs % 2400 >= 1450 ? -1 : 0);
    const blink = !moving && timeMs % 3700 >= 3250 && timeMs % 3700 < 3370;
    const runs = pose(side ? 'side' : dir, step, bob, blink);
    const ox = Math.round(x), oy = Math.round(y);
    ctx.save();
    for (const [color, dx, dy, width] of runs) {
      ctx.fillStyle = color;
      ctx.fillRect(ox + (dir === 'left' ? -dx - width : dx), oy + dy, width, 1);
    }
    ctx.restore();
  };
})();
