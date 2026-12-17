import mark from "./kivli.svg?raw";
import "./valley.css";

// One continuous ridge for each layer. Grow the trees from the same curve.
function ridge(side, layer, tone) {
  const height = (x) =>
    222 +
    layer * 49 +
    x * (0.39 - layer * 0.014) +
    Math.sin(x / 85 + layer * 0.75 + side * 5) * 23 +
    Math.sin(x / 38 + layer + side * 3) * 9 +
    Math.cos(x / 17 + layer) * 3;
  const points = [];
  const trees = [];
  const end = [618, 555, 480, 431, 368, 305][layer];
  for (let x = 0; x <= end; x += 3) {
    const y = height(x)+Math.max(0, x-end+120)**2*.0012;
    points.push(x + "," + y.toFixed(1));
    if (layer < 2 || x % (layer >= 4 ? 12 : 6)) continue;
    const scale =
      (0.28 + 0.12 * Math.sin(x * 74 + side) + 0.08 * Math.sin(x * 1.72)) *
      (layer - 1) ** 1.29;
    trees.push(
      '<use href="#fir" transform="translate(' +
        x +
        " " +
        (y + 3).toFixed(1) +
        ") scale(" +
        scale.toFixed(2) +
        ')"/>',
    );
  }
  const tip = height(end)+17;
  return (
    '<g fill="' +
    tone +
    '"><polygon points="0,660 ' +
    points.join(" ") +
    " " +
    (end + 55) +
    "," +
    Math.min(650,tip + 24) +
    " " +
    (end + 85) +
    ',660"/>' +
    trees.join("") +
    "</g>"
  );
}

export function landscape() {
  const hills = [0, 1]
    .map(
      (side) =>
        '<g transform="' +
        (side ? "translate(1440 0) scale(-1 1)" : "") +
        '">' +
        ["#daeafa", "#c5def9", "#9cc5f3", "#659fe9", "#3e7ed0", "#24559d"]
          .map((tone, i) => ridge(side, i, tone))
          .join("") +
        "</g>",
    )
    .join("");
  return `<svg class="art" viewBox="0 0 1440 620" preserveAspectRatio="none" aria-hidden="true">
 <defs>
 <path id="fir" d="M0-30 -3-21 -1-22 -5-15 -2-16 -7-9 -4-10 -9 0 0-2 9 0 4-10 7-9 2-16 5-15 1-22 3-21Z"/>
 <path id="cloud" d="M0 23Q15 15 35 16Q47 4 62 13C74-6 107-4 119 13Q148 7 161 20L201 23Z"/>
 </defs>
 <g class="cloud-bank" fill="white" opacity=".88">
 <use href="#cloud" transform="translate(42 81) scale(.83)"/><use href="#cloud" transform="translate(248 57) scale(.55)"/>
 <use href="#cloud" transform="translate(-35 176) scale(1.1)"/><use href="#cloud" transform="translate(1250 185) scale(1.2)"/>
 <use href="#cloud" transform="translate(1040 100) scale(.68)"/><use href="#cloud" transform="translate(1280 40) scale(.45)"/>
 </g>
 <g class="flock" stroke="#40679c" fill="none" stroke-linecap="round" stroke-width="3">
 <path d="M157 164q17-2 24 10 3-15 21-19M224 132q11-1 16 7 3-11 13-13M227 191q10-2 14 5 3-9 12-10"/>
 </g>
 <path d="M0 485 425 463Q565 497 697 504T1060 456L1440 500V630H0Z" fill="#e9f2fc"/>
 <path d="M0 515Q432 479 648 525T1122 486L1440 525V630H0Z" fill="#d3e5fb"/>
 <path d="M0 620V543Q534 580 685 556T1114 540L1440 560V630Z" fill="#bad6fa"/>
 <path d="M763 514C675 527 647 536 753 546S852 571 727 582L665 618H497C584 553 899 571 731 552S691 524 763 514" fill="white"/>
 ${hills}
 </svg>
 <div class="flight" aria-hidden="true"><div class="glide">${mark}</div></div>`;
}
