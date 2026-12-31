/* Riffpop guest application. See README.md. */
import { jsxRuntime } from "./runtime.js";

const ink = "#191625";

const paper = "#fff8dc";

const pink = "#ff78b7";

const yellow = "#ffda40";

const sky = "#68d9ff";

const lilac = "#a08bff";

const red = "#ff5252";

const mint = "#50e5ac";

const orange = "#ff7027";

function sparkle(x, y, size, fill = yellow) {
  return jsxRuntime.jsx("path", {
    transform: `translate(${x} ${y}) scale(${size / 18})`,
    fill: fill,
    d: "M0-21Q3-3 17 0Q3 4 0 21Q-4 3-17 0Q-3-3 0-21Z",
  });
}

function face(o, m, b = 1, r = 0) {
  return jsxRuntime.jsxs("g", {
    transform: `translate(${o} ${m}) rotate(${r}) scale(${b})`,
    strokeWidth: 4.5,
    children: [
      [-1, 1].map((j) =>
        jsxRuntime.jsxs(
          "g",
          {
            transform: `translate(${j * 15} 0)`,
            children: [
              jsxRuntime.jsx("ellipse", {
                rx: "15",
                ry: "23",
                fill: paper,
              }),
              jsxRuntime.jsx("ellipse", {
                cx: "4",
                cy: "3",
                rx: "8",
                ry: "14",
                fill: ink,
                stroke: "none",
              }),
              jsxRuntime.jsx("circle", {
                cx: "7",
                cy: "-2",
                r: "3",
                fill: "white",
                stroke: "none",
              }),
              jsxRuntime.jsx("ellipse", {
                cx: j * 19,
                cy: "20",
                rx: "8",
                ry: "4",
                fill: red,
                stroke: "none",
              }),
            ],
          },
          j,
        ),
      ),
      jsxRuntime.jsx("path", {
        d: "M-19 29Q0 37 22 24Q22 49 5 50Q-9 51-19 29Z",
        fill: ink,
      }),
      jsxRuntime.jsx("path", {
        d: "M-9 40Q-3 34 3 39Q8 31 16 38Q6 57-9 40",
        stroke: "none",
        fill: pink,
      }),
    ],
  });
}

function scotlandArt() {
  return jsxRuntime.jsxs("g", {
    transform: "translate(10 9) scale(.94) rotate(-9 120 125)",
    children: [
      jsxRuntime.jsx("path", {
        d: "M69 94Q29 107 12 40Q65 67 83 52L161 52Q195 67 225 22Q224 93 176 96",
        fill: paper,
      }),
      jsxRuntime.jsx("path", {
        d: "M42 70Q74 81 90 60M187 72Q203 69 210 59",
        stroke: yellow,
        strokeWidth: "8",
        fill: "none",
      }),
      jsxRuntime.jsx("path", {
        fill: orange,
        d: "M72 85Q50 73 14 92Q25 123 52 118L31 145L48 144L34 168L55 162Q47 179 41 181L69 178L72 193L91 184L150 188L161 203L163 185L185 191L179 172L204 178L188 148L208 153L191 118Q224 124 228 88Q197 69 175 90",
      }),
      jsxRuntime.jsx("path", {
        fill: pink,
        d: "M32 98Q56 93 59 107Q47 113 32 98M187 106Q196 91 213 96Q200 111 187 106",
      }),
      jsxRuntime.jsx("path", {
        stroke: "none",
        fill: "#c54124",
        d: "M63 92L51 131L67 125L53 154L72 146L73 172L163 171L160 147L180 154L170 125L185 129L171 85",
      }),
      jsxRuntime.jsx("path", {
        d: "M80 159Q100 217 151 190L160 150",
        fill: ink,
      }),
      jsxRuntime.jsx("path", {
        d: "M110 175Q118 215 137 210T145 175",
        fill: pink,
      }),
      jsxRuntime.jsx("path", {
        d: "M130 182L132 194",
        fill: "none",
        strokeWidth: "4",
      }),
      [-1, 1].map((o) =>
        jsxRuntime.jsxs(
          "g",
          {
            transform: `translate(${120 + o * 29} 114) rotate(${o * 10})`,
            children: [
              jsxRuntime.jsx("ellipse", {
                rx: "26",
                ry: "33",
                fill: paper,
              }),
              jsxRuntime.jsx("ellipse", {
                cx: 5 - o * 5,
                cy: "7",
                rx: "13",
                ry: "20",
                fill: ink,
                stroke: "none",
              }),
              jsxRuntime.jsx("circle", {
                cx: 9 - o * 5,
                cy: "6",
                r: "5",
                fill: "white",
                stroke: "none",
              }),
            ],
          },
          o,
        ),
      ),
      jsxRuntime.jsx("path", {
        d: "M68 162Q67 130 111 132Q163 124 174 152Q183 180 131 181Q72 190 68 162Z",
        fill: "#ffb5a2",
      }),
      jsxRuntime.jsx("path", {
        d: "M85 148Q91 141 104 142",
        stroke: paper,
        strokeWidth: "6",
      }),
      jsxRuntime.jsx("ellipse", {
        cx: "100",
        cy: "161",
        rx: "6",
        ry: "9",
        fill: ink,
      }),
      jsxRuntime.jsx("ellipse", {
        cx: "149",
        cy: "157",
        rx: "6",
        ry: "9",
        fill: ink,
      }),
      jsxRuntime.jsx("path", {
        d: "M58 103Q45 61 85 51L66 46L97 39L88 26L119 36Q130 19 154 18L146 36Q172 29 188 52L171 51Q197 75 182 107L157 82L162 105L130 84Q128 105 99 118L103 86Q88 103 58 103Z",
        fill: orange,
      }),
      jsxRuntime.jsx("path", {
        d: "M73 80Q80 66 94 64M109 65L111 59M136 53Q151 54 157 66",
        fill: "none",
        stroke: yellow,
        strokeWidth: "9",
      }),
      jsxRuntime.jsx("path", {
        d: "M75 91L84 82M137 70L148 78M115 96L118 77M60 129L65 118M181 122L185 132",
        fill: "none",
        strokeWidth: "4",
      }),
      sparkle(32, 192, 15),
      sparkle(193, 13, 14, paper),
    ],
  });
}


// New release covers, in the original Riffpop cartoon print style.
function expansionArt(index) {
  const h = (type, props) => jsxRuntime.jsx(type, props);
  const path = (d, fill=paper, extra={}) => h("path", {d,fill,...extra});
  const rect = (x,y,width,height,fill=paper,rx=9,extra={}) => h("rect",{x,y,width,height,rx,fill,...extra});
  const circle = (cx,cy,r,fill=paper,extra={}) => h("circle",{cx,cy,r,fill,...extra});
  const line = (d, stroke=ink, strokeWidth=6) => path(d,"none",{stroke,strokeWidth});
  const group = (children, transform="") => jsxRuntime.jsxs("g",{transform,children});
  const label = (x,y,word,size=22,fill=ink) => h("text",{x,y,fill,stroke:"none",fontFamily:"Arial,sans-serif",fontWeight:900,fontSize:size,textAnchor:"middle",children:word});
  switch(index) {
    case 28: return group([ // British Actors: clapperboard
      rect(41,88,158,119,ink,13),rect(50,92,140,105,paper,8),
      path("M38 78L192 39L201 76L48 115Z",ink),
      path("M53 75L79 68L92 96L66 102ZM107 61L133 55L147 82L120 89ZM161 48L184 42L196 69L175 75Z",paper,{stroke:"none"}),
      face(122,143,.92,0),sparkle(178,24,19,yellow),sparkle(22,162,17,pink)
    ],"rotate(-7 120 120)");
    case 29: return group([ // Debits & D-Pads
      rect(100,20,105,145,paper,11),rect(110,31,85,28,mint,5),label(153,52,"£££",20),
      ...[0,1,2].flatMap(r=>[0,1,2].map(c=>rect(111+c*28,70+r*28,22,22,[sky,yellow,pink][(r+c)%3],4,{strokeWidth:3}))),
      path("M35 104Q51 87 72 97L110 104Q135 97 150 122L169 175Q173 190 156 199Q146 203 134 192L106 165H77L48 194Q34 206 22 194Q12 184 20 163Z",lilac),
      line("M56 119V151M40 135H72",ink,9),circle(130,131,8,red),circle(145,146,8,yellow),circle(94,137,7,paper)
    ],"rotate(-8 120 120)");
    case 30: return group([ // 2000s Childhood: flip console
      rect(45,26,150,92,pink,13),rect(58,36,124,69,ink,7),rect(68,44,104,53,sky,5,{strokeWidth:3}),
      sparkle(120,70,25,yellow),rect(46,119,150,91,pink,13),rect(96,130,61,69,ink,7),rect(103,137,47,55,mint,4,{strokeWidth:3}),
      line("M70 144V175M55 159H84",ink,9),circle(173,144,7,yellow),circle(182,161,6,red),circle(164,177,6,paper),line("M54 117H188",ink,7)
    ],"rotate(10 120 120)");
    case 31: return group([ // Blockbuster Films
      path("M60 86L82 43H168L190 86Z",yellow),circle(76,66,16,paper),circle(105,42,14,paper),circle(137,55,16,paper),circle(165,40,15,paper),circle(184,68,13,paper),
      path("M46 78H198L176 218H69Z",red),path("M68 82L87 212H105L94 82ZM121 82L121 216H140L151 82ZM176 82L158 215H176L197 82Z",paper,{stroke:"none"}),
      face(121,132,.78,0),sparkle(214,48,19,sky)
    ],"rotate(-8 120 120)");
    case 32: return group([ // Internet Culture
      rect(27,45,185,126,paper,14),rect(40,58,159,98,sky,8),path("M99 171H142L147 193H177V208H62V193H92Z",lilac),
      path("M57 74H148Q161 74 161 88V112Q161 125 148 125H95L81 139V125H57Q45 125 45 112V88Q45 74 57 74Z",yellow),
      label(104,108,"LOL",28),path("M149 115L184 157L167 157L158 179L147 146L133 155Z",paper),sparkle(180,35,17,pink)
    ],"rotate(5 120 120)");
    case 33: return group([ // British Food: tea and snacks
      circle(119,151,68,paper),circle(119,151,51,mint),
      path("M164 79Q209 69 209 111Q205 147 167 140L167 122Q185 128 187 111Q188 94 167 98Z",paper),
      path("M63 70H173V132Q170 170 118 173Q68 170 63 132Z",yellow),path("M70 73Q117 50 166 73Q161 94 116 93Q77 94 70 73Z","#9a5b39"),
      face(118,119,.66,0),line("M92 48Q71 26 93 11M128 46Q109 24 132 10",paper,8),
      circle(181,194,26,orange),circle(173,188,3,ink,{stroke:"none"}),circle(188,180,4,ink,{stroke:"none"}),circle(188,201,4,ink,{stroke:"none"})
    ],"rotate(-6 120 120)");
    case 34: return group([ // Rock & Metal Bands: electric guitar
      path("M95 125L72 92Q49 79 43 107L49 137Q18 154 31 184Q46 223 84 211L111 194Q151 211 163 179Q170 157 144 148L127 129Z",red),
      path("M103 145L170 38L187 45L123 161Z",paper),path("M167 42L171 15L199 19L204 33L187 49Z",orange),
      rect(91,148,30,17,ink,4),rect(77,171,31,10,ink,4),circle(134,177,8,yellow),line("M89 185L186 28M97 189L192 33",paper,3),sparkle(43,52,18,yellow),sparkle(199,120,23,mint)
    ],"rotate(-8 120 120)");
    case 35: return group([ // Animals: smiling tiger
      circle(63,66,37,orange),circle(178,66,37,orange),circle(63,66,19,pink,{strokeWidth:4}),circle(178,66,19,pink,{strokeWidth:4}),
      path("M120 35Q190 35 205 106Q222 177 157 211Q120 226 78 210Q19 184 34 111Q45 37 120 35Z",orange),
      path("M100 41L116 83L128 41ZM53 77L88 103L47 104ZM43 129L77 140L43 153ZM186 77L152 103L193 104ZM199 128L162 140L198 153Z",ink,{stroke:"none"}),
      path("M71 144Q95 124 120 143Q146 124 169 145Q179 184 120 198Q64 184 71 144Z",paper),
      face(120,118,.9,0),line("M65 167L33 161M66 181L38 188M175 167L207 161M174 181L202 188",ink,4)
    ]);
    case 36: return group([ // Travel & Holidays
      rect(49,72,142,131,sky,20),rect(66,85,108,110,sky,12,{strokeWidth:3}),path("M89 72V48Q89 36 101 36H140Q151 36 151 48V72H137V51H103V72Z",ink),rect(61,79,16,122,yellow,3),rect(163,79,16,122,yellow,3),
      path("M87 112L157 98L165 138L95 152Z",paper),label(125,128,"✈",29),circle(66,210,10,ink),circle(174,210,10,ink),sparkle(196,49,24,pink),sparkle(31,40,15,yellow)
    ],"rotate(9 120 120)");
    case 38: return group([ // Film & TV Stars
      path("M120 12L150 78L224 87L170 139L186 213L120 176L54 213L70 139L16 87L90 78Z",yellow),
      face(120,120,1,0),sparkle(31,31,20,paper),sparkle(200,187,20,mint)
    ],"rotate(-8 120 120)");
    case 39: return group([ // Film & TV Characters
      rect(32,54,175,132,ink,19),rect(43,65,153,108,sky,12),circle(120,119,42,pink,{strokeWidth:4}),
      face(120,116,.72,0),line("M93 53L70 22M147 53L171 22",ink,8),rect(66,190,108,15,yellow,6),
      sparkle(210,39,17,paper)
    ],"rotate(7 120 120)");
    case 40: return group([ // Gaming Icons
      path("M33 98Q49 76 77 85L162 85Q191 74 207 101L230 166Q235 187 215 198Q203 206 189 191L155 157H85L49 190Q32 206 16 194Q4 185 11 164Z",lilac),
      line("M58 105V146M38 125H79",ink,10),circle(177,117,10,yellow),circle(198,137,10,red),circle(153,137,10,mint),circle(176,158,10,sky),
      rect(99,118,40,20,paper,6),sparkle(122,42,28,yellow),sparkle(42,53,14,pink)
    ]);
    case 41: return group([ // Sporting Legends
      path("M67 48H173V102Q173 139 134 155V185H165V206H75V185H106V155Q67 139 67 102Z",yellow),
      path("M67 62H37V91Q37 124 72 125M173 62H203V91Q203 124 168 125", "none",{stroke:ink,strokeWidth:12}),
      face(120,95,.75,0),sparkle(31,163,20,paper),sparkle(209,159,22,pink)
    ],"rotate(-7 120 120)");
    case 42: return group([ // Famous Brands
      path("M83 65V47Q83 19 120 19Q157 19 157 47V65", "none",{stroke:ink,strokeWidth:9}),
      path("M49 61H191L208 207H32Z",mint),path("M47 76H193L203 194H37Z",paper,{strokeWidth:3}),
      path("M120 83L175 121L120 160L65 121Z",pink),face(120,121,.65,0),
      sparkle(28,40,18,yellow),sparkle(211,41,20,sky)
    ],"rotate(6 120 120)");
    case 37: return group([ // Pub Quiz Mix
      path("M120 15L145 55L191 39L188 86L227 120L186 145L197 192L148 184L120 225L90 185L42 198L51 149L13 120L53 88L48 40L95 56Z",yellow),
      circle(120,120,74,lilac),circle(120,120,61,paper,{strokeWidth:4}),label(120,153,"?",93,ink),sparkle(177,57,22,red),sparkle(59,186,20,mint)
    ],"rotate(-8 120 120)");
  }
}

function illustration(index) {
  if (index >= 28 && index <= 42) return expansionArt(index);
  switch (index) {
    case 0:
      return scotlandArt();
    case 1:
      return jsxRuntime.jsxs(jsxRuntime.Fragment, {
        children: [
          jsxRuntime.jsx("path", {
            d: "M46 69L32 32L79 48L95 13L123 45L174 16L170 61L221 60L199 106L233 137L183 151L203 197L150 186L124 226L92 188L37 207L49 161L9 137L33 109L9 83Z",
            fill: yellow,
          }),
          jsxRuntime.jsxs("g", {
            transform: "rotate(-13 120 120)",
            children: [
              jsxRuntime.jsx("path", {
                d: "M48 118Q73 61 103 78L121 91Q138 67 155 79Q176 82 195 117Q151 209 48 118Z",
                fill: red,
              }),
              jsxRuntime.jsx("path", {
                d: "M62 119Q127 105 179 118Q119 177 62 119",
                fill: ink,
              }),
              jsxRuntime.jsx("path", {
                d: "M70 119Q126 106 174 117L162 129L133 132L125 120L122 133L86 132Z",
                fill: paper,
                strokeWidth: "4",
              }),
              jsxRuntime.jsx("path", {
                d: "M96 148Q157 119 177 153Q183 170 165 176Q150 182 135 158Q110 159 96 148",
                fill: pink,
              }),
              jsxRuntime.jsx("path", {
                d: "M127 144Q149 140 157 151",
                fill: "none",
                strokeWidth: "4",
              }),
            ],
          }),
        ],
      });
    case 2:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(13 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            fill: mint,
            d: "M23 60L84 39L152 59L215 31V175L151 204L84 182L23 208Z",
          }),
          jsxRuntime.jsx("path", {
            fill: sky,
            d: "M84 39L152 59V204L84 182Z",
          }),
          jsxRuntime.jsx("path", {
            d: "M41 174Q35 117 74 134T112 147T175 129",
            fill: "none",
            strokeDasharray: "5 13",
          }),
          jsxRuntime.jsx("path", {
            d: "M165 69L198 102M196 68L166 103",
            stroke: red,
            strokeWidth: "12",
          }),
          jsxRuntime.jsx("path", {
            d: "M119 166Q23 88 65 45C107 0 186 45 150 111Z",
            fill: red,
          }),
          face(105, 75, 0.94, -17),
        ],
      });
    case 3:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-7 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M56 202L70 68H171L188 202",
            fill: red,
          }),
          jsxRuntime.jsx("path", {
            d: "M52 76L120 27L187 76Z",
            fill: sky,
          }),
          jsxRuntime.jsx("path", {
            d: "M119 39V13L152 21L119 30",
            fill: yellow,
          }),
          jsxRuntime.jsx("circle", {
            cx: "120",
            cy: "123",
            r: "66",
            fill: yellow,
          }),
          jsxRuntime.jsx("circle", {
            cx: "120",
            cy: "123",
            r: "55",
            fill: paper,
            strokeDasharray: "1 12.28",
            strokeWidth: "9",
          }),
          jsxRuntime.jsx("path", {
            d: "M120 111L89 94M120 111L150 80",
            fill: "none",
          }),
          face(118, 126, 0.81, 4),
          jsxRuntime.jsx("path", {
            d: "M49 195H191V211H49Z",
            fill: sky,
          }),
        ],
      });
    case 4:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-11 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M15 193L102 52L193 187L90 217Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M102 52L90 217L193 187Z",
            fill: orange,
          }),
          jsxRuntime.jsx("path", {
            d: "M57 131L96 142M35 164L95 176M72 136V149M54 169V185",
            fill: "none",
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("circle", {
            cx: "178",
            cy: "66",
            r: "29",
            fill: red,
          }),
          jsxRuntime.jsx("path", {
            d: "M66 112L163 110L157 142Q127 153 118 125L114 125Q102 155 74 141Z",
            fill: ink,
          }),
          jsxRuntime.jsx("path", {
            d: "M85 119L80 131M100 119L94 131M145 118L139 131",
            stroke: paper,
            strokeWidth: "5",
          }),
          jsxRuntime.jsx("path", {
            d: "M106 159Q120 174 135 152",
            fill: "none",
          }),
        ],
      });
    case 5:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-22 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M20 141Q26 40 127 48Q208 55 221 144Q228 184 197 168Q193 194 159 179Q142 204 117 185Q90 200 75 179Q38 188 43 165Q11 175 20 141Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M20 140Q105 181 221 144Q214 50 125 46Q29 42 20 140Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M39 123Q50 91 74 79M167 83Q186 92 195 119",
            fill: "none",
            stroke: "#ffc366",
            strokeWidth: "10",
          }),
          face(117, 99, 1.12, 9),
          jsxRuntime.jsx("path", {
            d: "M101 51Q84 25 113 22Q126 19 131 37Q153 12 166 32Q180 56 122 67Z",
            fill: red,
          }),
        ],
      });
    case 6:
      return jsxRuntime.jsxs(jsxRuntime.Fragment, {
        children: [
          jsxRuntime.jsx("path", {
            d: "M164 36A96 96 0 1 1 72 204M120 211V223M86 223H153",
            fill: "none",
            strokeWidth: "11",
          }),
          jsxRuntime.jsx("circle", {
            cx: "110",
            cy: "118",
            r: "83",
            fill: sky,
          }),
          jsxRuntime.jsx("path", {
            d: "M34 87Q42 56 84 41L105 59L87 79L95 102L58 125L45 107ZM157 50Q206 87 187 146L161 132L153 110L133 96L144 81ZM85 146L131 139L151 165L118 198L96 186Z",
            fill: mint,
            strokeWidth: "4",
          }),
          face(111, 107, 1.34, -10),
        ],
      });
    case 7:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(13 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M147 19C215 80 140 169 53 130C78 245 225 211 217 107Q216 47 147 19Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M34 177Q63 161 51 129Q30 56 92 48Q150 39 155 110Q153 147 185 157L151 183L130 167L104 194L85 173L67 191Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M65 107Q79 127 93 105M110 104Q123 122 135 99",
            fill: "none",
          }),
          jsxRuntime.jsx("ellipse", {
            cx: "104",
            cy: "133",
            rx: "9",
            ry: "11",
            fill: ink,
          }),
          jsxRuntime.jsx("path", {
            d: "M25 67H46L25 90H46M95 13H116L95 33H116",
            fill: "none",
          }),
        ],
      });
    case 8:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-14 120 120)",
        children: [
          jsxRuntime.jsx("circle", {
            cx: "67",
            cy: "173",
            r: "37",
            fill: ink,
          }),
          jsxRuntime.jsx("circle", {
            cx: "176",
            cy: "173",
            r: "37",
            fill: ink,
          }),
          jsxRuntime.jsx("circle", {
            cx: "67",
            cy: "173",
            r: "17",
            fill: paper,
          }),
          jsxRuntime.jsx("circle", {
            cx: "176",
            cy: "173",
            r: "17",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M15 149V83H76V45H150L178 104H215L224 156H201Q175 118 151 158H95Q66 112 39 151Z",
            fill: orange,
          }),
          jsxRuntime.jsx("path", {
            d: "M91 59H141L158 101H91Z",
            fill: sky,
          }),
          face(119, 87, 0.93, 6),
          jsxRuntime.jsx("path", {
            d: "M24 128L45 82L48 102L69 82L57 125Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M199 125H221V141H199Z",
            fill: paper,
          }),
        ],
      });
    case 9:
      return jsxRuntime.jsxs(jsxRuntime.Fragment, {
        children: [
          jsxRuntime.jsx("path", {
            d: "M28 66L73 95L62 28L119 80L171 12L163 90L223 58L187 142L209 199L114 177L31 211L58 150Z",
            fill: red,
          }),
          jsxRuntime.jsx("path", {
            d: "M83 146C19 63 166 28 178 107Q182 140 157 151V183H88Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M69 108L112 125Q85 159 69 108M163 105L126 125Q157 153 163 105M117 138L109 148L126 148Z",
            fill: ink,
          }),
          jsxRuntime.jsx("path", {
            d: "M104 181V166M121 181V166M139 181V166",
            fill: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M156 130L190 117L180 147L211 132L167 195L173 162L147 171Z",
            fill: yellow,
          }),
        ],
      });
    case 10:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(12 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M119 82C114 19 179 71 169 12",
            fill: "none",
            strokeWidth: "10",
          }),
          jsxRuntime.jsx("path", {
            d: "M34 95Q51 54 91 76H147Q192 50 210 98L229 176Q224 228 165 169H77Q12 226 13 171Z",
            fill: lilac,
          }),
          jsxRuntime.jsx("path", {
            d: "M45 106H57V93H72V106H85V121H72V134H57V121H45Z",
            fill: paper,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("circle", {
            cx: "185",
            cy: "103",
            r: "11",
            fill: red,
          }),
          jsxRuntime.jsx("circle", {
            cx: "164",
            cy: "128",
            r: "11",
            fill: yellow,
          }),
          face(124, 114, 0.89, -12),
        ],
      });
    case 11:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-10 120 120)",
        children: [
          jsxRuntime.jsx("rect", {
            x: "143",
            y: "82",
            width: "72",
            height: "89",
            rx: "22",
            fill: paper,
          }),
          jsxRuntime.jsx("rect", {
            x: "157",
            y: "99",
            width: "41",
            height: "54",
            rx: "9",
            fill: orange,
          }),
          jsxRuntime.jsx("rect", {
            x: "47",
            y: "53",
            width: "126",
            height: "155",
            rx: "17",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M67 184V107M151 184V96",
            stroke: orange,
            strokeWidth: "12",
          }),
          jsxRuntime.jsx("path", {
            d: "M45 90Q17 66 49 49Q57 25 84 36Q108 4 137 36Q180 23 182 60Q199 91 159 88Q146 75 131 88Q103 70 81 89V119Q60 139 58 112V88Z",
            fill: paper,
          }),
          face(113, 131, 1.03, 7),
        ],
      });
    case 12:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(8 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M18 72Q66 49 119 84Q172 49 222 72V206Q165 184 119 215Q74 182 18 206Z",
            fill: red,
          }),
          jsxRuntime.jsx("path", {
            d: "M31 49Q76 40 119 84Q165 43 209 49V183Q161 174 119 205Q72 170 31 183Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M119 84V205M50 81L83 89M153 89L187 78M48 155L72 158M159 157L185 151",
            fill: "none",
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M122 82C97 74 49 22 97 20Q114 18 122 39Q146 5 164 30Q175 54 122 82Z",
            fill: pink,
          }),
          face(120, 126, 1.15, -7),
        ],
      });
    case 13:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-6 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M25 21H210M75 21V75M164 21V75",
            fill: "none",
            strokeWidth: "11",
          }),
          jsxRuntime.jsx("path", {
            d: "M23 75H65Q120 11 173 75H215V171H181Q120 239 58 171H23Z",
            fill: mint,
          }),
          jsxRuntime.jsx("path", {
            d: "M34 86H76Q121 32 165 86H204V160H171Q120 218 67 160H34Z",
            fill: ink,
            stroke: paper,
            strokeWidth: "3",
          }),
          jsxRuntime.jsx("path", {
            d: "M69 154L56 97L94 115L120 75L145 115L182 94L169 154Z",
            fill: yellow,
          }),
          face(119, 125, 0.78, 7),
        ],
      });
    case 14:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-10 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M96 178H142V225H96Z",
            fill: orange,
          }),
          jsxRuntime.jsx("path", {
            d: "M120 32L56 105H79L32 150H63L16 199Q116 220 222 199L179 150H206L162 103H186Z",
            fill: mint,
          }),
          jsxRuntime.jsx("path", {
            d: "M44 145Q108 182 177 101",
            fill: "none",
            stroke: yellow,
            strokeWidth: "10",
          }),
          jsxRuntime.jsx("path", {
            d: "M120 8L129 28L155 29L135 45L142 70L120 56L97 70L105 45L85 28L111 28Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("circle", {
            cx: "68",
            cy: "180",
            r: "14",
            fill: red,
          }),
          jsxRuntime.jsx("circle", {
            cx: "169",
            cy: "160",
            r: "12",
            fill: pink,
          }),
          face(119, 119, 1.14, 9),
        ],
      });
    case 15:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-8 120 120)",
        children: [
          jsxRuntime.jsx("circle", {
            cx: "120",
            cy: "104",
            r: "77",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M37 139H203M48 154H195M60 169H181",
            stroke: red,
            strokeWidth: "8",
          }),
          jsxRuntime.jsx("path", {
            d: "M20 192H220L179 134H63Z",
            fill: ink,
          }),
          jsxRuntime.jsx("path", {
            d: "M120 144V188",
            stroke: paper,
            strokeDasharray: "11 11",
            strokeWidth: "5",
          }),
          jsxRuntime.jsx("path", {
            d: "M55 140Q82 87 120 96Q156 87 186 140V163H55Z",
            fill: pink,
          }),
          jsxRuntime.jsx("path", {
            d: "M79 132L96 108H142L162 132Z",
            fill: sky,
          }),
          jsxRuntime.jsx("circle", {
            cx: "74",
            cy: "161",
            r: "15",
            fill: ink,
          }),
          jsxRuntime.jsx("circle", {
            cx: "165",
            cy: "161",
            r: "15",
            fill: ink,
          }),
          jsxRuntime.jsx("path", {
            d: "M163 43Q195 24 211 47M163 43Q198 60 221 52M163 43Q152 76 139 78M163 43Q143 26 117 38M163 43L167 91",
            fill: "none",
            stroke: ink,
            strokeWidth: "5",
          }),
          sparkle(39, 67, 14, paper),
        ],
      });
    case 16:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-10 120 120)",
        children: [
          jsxRuntime.jsx("rect", {
            x: "36",
            y: "46",
            width: "160",
            height: "155",
            rx: "4",
            fill: "#efe0b3",
          }),
          jsxRuntime.jsx("path", {
            d: "M51 75H181M51 95H181M51 166H181M51 180H181",
            strokeWidth: "5",
            fill: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M64 114H174V155H64Z",
            fill: "#687c69",
          }),
          jsxRuntime.jsx("circle", {
            cx: "87",
            cy: "135",
            r: "18",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M84 135L91 126M111 121H164M111 133H164M111 145H164",
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M70 46L90 17",
            strokeWidth: "7",
          }),
          jsxRuntime.jsx("rect", {
            x: "49",
            y: "55",
            width: "133",
            height: "15",
            fill: ink,
            stroke: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M55 62H176",
            stroke: paper,
            strokeWidth: "3",
            strokeDasharray: "8 5",
          }),
          sparkle(204, 24, 13, yellow),
        ],
      });
    case 17:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(13 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M44 195Q88 211 135 205",
            stroke: ink,
            strokeWidth: "8",
            fill: "none",
          }),
          jsxRuntime.jsx("circle", {
            cx: "126",
            cy: "116",
            r: "78",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M123 76L152 95L145 126L109 135L88 108Z",
            fill: ink,
          }),
          jsxRuntime.jsx("path", {
            d: "M117 39L123 76M200 86L152 95M176 171L145 126M76 177L109 135M48 85L88 108",
            fill: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M51 170L29 189M42 145L18 157M59 188L42 212",
            stroke: orange,
            strokeWidth: "7",
            fill: "none",
          }),
          sparkle(196, 43, 16, yellow),
        ],
      });
    case 18:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-9 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M91 46L63 19M141 46L171 12",
            fill: "none",
            strokeWidth: "7",
          }),
          jsxRuntime.jsx("rect", {
            x: "20",
            y: "47",
            width: "199",
            height: "145",
            rx: "22",
            fill: lilac,
          }),
          jsxRuntime.jsx("rect", {
            x: "32",
            y: "59",
            width: "145",
            height: "118",
            rx: "22",
            fill: mint,
          }),
          jsxRuntime.jsx("circle", {
            cx: "193",
            cy: "81",
            r: "9",
            fill: yellow,
          }),
          jsxRuntime.jsx("circle", {
            cx: "193",
            cy: "105",
            r: "9",
            fill: red,
          }),
          jsxRuntime.jsx("path", {
            d: "M188 136V165M199 136V165",
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M54 199H76M164 199H187",
            strokeWidth: "10",
          }),
          face(102, 105, 1.15, 5),
        ],
      });
    case 19:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(8 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M24 173L67 125L90 157L133 111L177 154L214 126",
            stroke: red,
            strokeWidth: "13",
            fill: "none",
          }),
          jsxRuntime.jsx("circle", {
            cx: "119",
            cy: "46",
            r: "30",
            fill: pink,
          }),
          jsxRuntime.jsx("path", {
            d: "M119 77L105 122L69 144M113 93L65 67L40 95M115 95L159 64L186 87M105 122L134 166L177 172",
            fill: "none",
            stroke: ink,
            strokeWidth: "15",
          }),
          jsxRuntime.jsx("path", {
            d: "M33 95L48 95M180 87L195 83",
            stroke: paper,
            strokeWidth: "5",
          }),
          sparkle(194, 34, 22, mint),
          sparkle(44, 44, 15, paper),
        ],
      });
    case 20:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-12 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M31 63H213L122 153Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M48 82H197L122 145Z",
            fill: pink,
          }),
          jsxRuntime.jsx("path", {
            d: "M122 153V208M72 208H173",
            strokeWidth: "10",
            fill: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M163 67L201 12",
            stroke: mint,
            strokeWidth: "9",
            fill: "none",
          }),
          jsxRuntime.jsx("circle", {
            cx: "49",
            cy: "62",
            r: "30",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M49 32V62L71 81M23 76L49 62L69 42",
            strokeWidth: "3",
            fill: "none",
          }),
          sparkle(197, 149, 18, paper),
          sparkle(42, 171, 13, mint),
        ],
      });
    case 21:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-10 120 123)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M54 110Q2 100 30 69Q48 55 73 65M164 80Q228 44 214 89Q210 102 190 107",
            fill: "none",
            strokeWidth: "5",
          }),
          jsxRuntime.jsx("path", {
            d: "M91 65H145V92C222 115 223 212 151 220H83C9 210 14 116 91 92Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M47 137Q78 109 118 128T191 135Q212 194 149 209H83Q25 197 47 137Z",
            fill: lilac,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M88 52L79 23L147 11L140 53Z",
            fill: orange,
            transform: "rotate(-16 115 23) translate(-9 -8)",
          }),
          jsxRuntime.jsx("path", {
            d: "M86 23L103 16M108 33L116 30",
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("rect", {
            x: "78",
            y: "53",
            width: "80",
            height: "22",
            rx: "9",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M82 110Q65 114 58 126",
            fill: "none",
            stroke: "white",
            strokeWidth: "9",
          }),
          face(112, 143, 1.02, 7),
          jsxRuntime.jsx("circle", {
            cx: "167",
            cy: "169",
            r: "7",
            fill: pink,
            strokeWidth: "3",
          }),
          jsxRuntime.jsx("circle", {
            cx: "73",
            cy: "183",
            r: "6",
            fill: mint,
            strokeWidth: "3",
          }),
          sparkle(178, 100, 32, yellow),
          sparkle(56, 57, 17, pink),
          jsxRuntime.jsx("path", {
            d: "M155 48L171 31M185 65L204 58",
            fill: "none",
          }),
        ],
      });
    case 22:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-9 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M118 160Q113 189 127 222",
            fill: "none",
            strokeWidth: "15",
          }),
          jsxRuntime.jsx("path", {
            d: "M118 211Q74 217 31 171L56 173L35 140L78 154L78 137Q111 161 118 211ZM123 208Q176 215 214 147L184 159L197 126L157 150L152 135Q127 163 123 208Z",
            fill: mint,
          }),
          jsxRuntime.jsx("path", {
            d: "M118 209L68 174M124 206L170 163",
            fill: "none",
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M69 108Q45 84 44 41L79 65L74 19L109 54L120 7L137 52L167 19L163 66L195 46Q192 88 168 112Z",
            fill: pink,
          }),
          jsxRuntime.jsx("path", {
            d: "M91 91L80 75M118 90V64M148 90L159 72",
            fill: "none",
            strokeWidth: "8",
            stroke: "#cd2675",
          }),
          jsxRuntime.jsx("path", {
            d: "M120 181Q54 168 54 88L82 103L89 78L113 97L132 75L146 101L180 81Q188 156 120 181Z",
            fill: "#0aab7a",
          }),
          face(117, 121, 0.94, 6),
          sparkle(207, 102, 16),
        ],
      });
    case 23:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-5 120 120)",
        children: [
          jsxRuntime.jsx("circle", {
            cx: "114",
            cy: "117",
            r: "93",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M18 205L47 148L89 129L189 137L226 205Z",
            fill: lilac,
          }),
          jsxRuntime.jsx("path", {
            d: "M42 205L71 160L118 153L94 205ZM147 205L160 153L193 205Z",
            fill: "#6952aa",
            stroke: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M120 63V10",
            strokeWidth: "6",
          }),
          jsxRuntime.jsx("path", {
            d: "M120 12C141 2 154 25 177 16V43C157 52 141 31 120 39Z",
            fill: "#1870da",
          }),
          jsxRuntime.jsx("path", {
            d: "M124 16L173 39M125 34L172 21",
            stroke: paper,
            strokeWidth: "5",
            fill: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M36 158V103L29 96V71H46V83H60V71H77V108H161V71H178V83H192V71H209V96L202 103V158Z",
            fill: orange,
          }),
          jsxRuntime.jsx("path", {
            d: "M51 115H60V135H51ZM178 115H187V135H178Z",
            fill: ink,
            strokeWidth: "3",
          }),
          jsxRuntime.jsx("path", {
            d: "M73 165V85L66 78V53H87V65H108V53H130V65H151V53H172V78L165 85V165Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M75 85H164",
            fill: "none",
            strokeWidth: "4",
          }),
          face(119, 112, 0.88, 4),
          jsxRuntime.jsx("path", {
            d: "M31 207H207",
            strokeWidth: "8",
          }),
        ],
      });
    case 24:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(8 120 120)",
        children: [
          jsxRuntime.jsx("rect", {
            x: "31",
            y: "87",
            width: "181",
            height: "119",
            rx: "13",
            fill: "#007b62",
          }),
          jsxRuntime.jsx("path", {
            d: "M32 115H211V126H32Z",
            stroke: "none",
            fill: "#004c41",
          }),
          [0, -22].map((m) =>
            jsxRuntime.jsxs(
              "g",
              {
                transform: `rotate(${m} 40 94)`,
                children: [
                  jsxRuntime.jsx("rect", {
                    x: "28",
                    y: "80",
                    width: "185",
                    height: "29",
                    rx: "4",
                    fill: red,
                  }),
                  [42, 80, 118, 156].map((b) =>
                    jsxRuntime.jsx(
                      "path",
                      {
                        transform: `translate(${b} 0)`,
                        d: m ? "M0 83H18L34 106H16Z" : "M16 83H34L18 106H0Z",
                        stroke: "none",
                        fill: paper,
                      },
                      b,
                    ),
                  ),
                ],
              },
              m,
            ),
          ),
          jsxRuntime.jsx("path", {
            d: "M29 81H53L65 109H29Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("circle", {
            cx: "43",
            cy: "96",
            r: "5",
            fill: ink,
            stroke: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M74 61Q54 52 33 66Q37 46 19 37Q42 39 43 21Q66 53 74 61ZM73 60Q62 35 81 14Q89 28 105 22Q100 42 110 47Q94 56 73 60Z",
            fill: mint,
            strokeWidth: "5",
          }),
          jsxRuntime.jsx("circle", {
            cx: "61",
            cy: "62",
            r: "11",
            fill: red,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("circle", {
            cx: "81",
            cy: "55",
            r: "12",
            fill: red,
            strokeWidth: "4",
          }),
          face(121, 149, 1.05, -11),
          sparkle(59, 164, 15, yellow),
          sparkle(181, 147, 13, paper),
        ],
      });
    case 25:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(12 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M45 31V200M195 31V200",
            strokeWidth: "13",
            fill: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M60 36H180Q178 85 134 107V124Q180 151 180 201H60Q60 152 106 124V107Q60 85 60 36Z",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M75 63Q93 61 116 71T164 65Q152 89 120 105Q88 90 75 63Z",
            fill: orange,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M120 109V135",
            stroke: orange,
            strokeDasharray: "2 8",
            strokeWidth: "7",
          }),
          jsxRuntime.jsx("path", {
            d: "M65 198Q65 163 120 137Q175 161 175 198Z",
            fill: yellow,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("rect", {
            x: "29",
            y: "18",
            width: "182",
            height: "24",
            rx: "12",
            fill: orange,
          }),
          jsxRuntime.jsx("rect", {
            x: "29",
            y: "192",
            width: "182",
            height: "24",
            rx: "12",
            fill: orange,
          }),
          jsxRuntime.jsx("path", {
            d: "M47 27H90M47 202H74",
            stroke: yellow,
            strokeWidth: "6",
          }),
          jsxRuntime.jsx("ellipse", {
            cx: "105",
            cy: "150",
            rx: "12",
            ry: "18",
            fill: paper,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("ellipse", {
            cx: "109",
            cy: "151",
            rx: "6",
            ry: "11",
            fill: ink,
            stroke: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M129 152Q139 137 150 151M111 171Q122 186 137 165",
            fill: "none",
            strokeWidth: "5",
          }),
          sparkle(184, 107, 23, mint),
          sparkle(56, 121, 16, pink),
        ],
      });
    case 26:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-12 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M88 36Q120 25 152 36L198 53L228 109L185 132L174 111V206H66V111L55 132L12 109L42 53Z",
            fill: "#3175f5",
          }),
          jsxRuntime.jsx("path", {
            d: "M87 39L66 72L69 203H88ZM109 63H131V203H109ZM151 39L174 72L171 203H151Z",
            fill: paper,
            stroke: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M83 38L86 31Q119 21 154 31L157 38Q146 66 120 73Q94 66 83 38Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M98 37Q122 29 142 37Q133 54 120 57Q106 52 98 37Z",
            fill: ink,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M26 83L66 104L55 124L16 103Z",
            fill: yellow,
            strokeWidth: "5",
          }),
          jsxRuntime.jsx("path", {
            d: "M180 121L222 99M68 190H172",
            fill: "none",
            strokeWidth: "5",
          }),
          jsxRuntime.jsx("path", {
            d: "M65 111V82M175 111V82",
            fill: "none",
          }),
          face(119, 113, 1.21, 10),
          jsxRuntime.jsx("circle", {
            cx: "178",
            cy: "178",
            r: "35",
            fill: paper,
          }),
          jsxRuntime.jsx("path", {
            d: "M178 161L194 173L187 190H169L162 173Z",
            fill: ink,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M178 143V161M194 173L211 166M187 190L198 206M169 190L157 205M162 173L145 166",
            fill: "none",
            strokeWidth: "4",
          }),
        ],
      });
    case 27:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-9 120 120)",
        children: [
          jsxRuntime.jsx("path", {
            d: "M120 13L153 79L227 88L173 142L188 216L120 182L52 216L67 142L13 88L87 79Z",
            fill: orange,
          }),
          jsxRuntime.jsx("path", {
            d: "M120 8L151 73L222 82L166 133L182 201L120 169L58 201L74 133L18 82L89 73Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M50 90H190L184 125Q177 146 143 136Q129 132 125 108H115Q111 132 97 136Q63 146 56 125Z",
            fill: ink,
          }),
          jsxRuntime.jsx("path", {
            d: "M78 100L66 114M96 100L74 125M152 100L141 114M170 100L149 125",
            stroke: sky,
            strokeWidth: "7",
            fill: "none",
          }),
          jsxRuntime.jsx("path", {
            d: "M100 145Q119 153 141 139Q136 172 108 160Z",
            fill: ink,
            strokeWidth: "4",
          }),
          jsxRuntime.jsx("path", {
            d: "M107 154Q116 148 121 154Q127 146 136 150Q126 169 107 154Z",
            fill: pink,
            stroke: "none",
          }),
          sparkle(187, 89, 25, paper),
          sparkle(48, 153, 15, mint),
          jsxRuntime.jsx("path", {
            d: "M51 48L65 61M75 30L80 49M169 40L158 56",
            strokeWidth: "7",
            fill: "none",
          }),
        ],
      });
    default:
      return jsxRuntime.jsxs("g", {
        transform: "rotate(-13 120 120)",
        children: [
          jsxRuntime.jsx("rect", {
            x: "46",
            y: "41",
            width: "150",
            height: "165",
            rx: "20",
            fill: pink,
          }),
          jsxRuntime.jsx("path", {
            d: "M43 43H196V85H43Z",
            fill: yellow,
          }),
          jsxRuntime.jsx("path", {
            d: "M120 41Q87 13 70 24Q47 48 120 41Q145 6 169 22Q192 46 120 41Z",
            fill: red,
          }),
          face(120, 135, 1.33, 4),
        ],
      });
  }
}

function BuiltInArt({ index: index }) {
  return jsxRuntime.jsxs("svg", {
    viewBox: "0 0 240 240",
    width: "100%",
    height: "100%",
    style: {
      display: "block",
      overflow: "visible",
      pointerEvents: "none",
    },
    "aria-hidden": "true",
    fill: paper,
    stroke: ink,
    strokeWidth: "6",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    children: [
      index !== 0 &&
        jsxRuntime.jsxs(jsxRuntime.Fragment, {
          children: [
            sparkle(24, 41, 16, paper),
            sparkle(209, 195, 14, yellow),
            sparkle(193, 27, 9, pink),
          ],
        }),
      illustration(index),
    ],
  });
}
export {
  ink,
  paper,
  pink,
  yellow,
  sky,
  lilac,
  red,
  mint,
  orange,
  sparkle,
  face,
  scotlandArt,
  illustration,
  BuiltInArt,
};
