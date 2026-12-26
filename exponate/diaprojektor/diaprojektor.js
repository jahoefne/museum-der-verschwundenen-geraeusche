/* Diaprojektor: Blick vom Platz hinter dem Gerät auf die Leinwand.
   Klang und Zeichnung lesen denselben Zeitplan Z, deshalb gehört zu jedem Teilgeräusch eine Bewegung. */
(() => {
  'use strict';

  /* ---------- Acht Urlaubsdias, je 360 x 240, in den Farben alter Diafilme ---------- */
  const DIAS = [
    { titel: 'Am Pass', strahl: '#dfe9cf', rahmen: '#f4efe4', bild: `
      <path fill="#7fbac4" d="M0 0h360v240H0z"/><path fill="#a9d1cd" d="M0 46h360v70H0z"/><path fill="#d8e2c9" d="M0 84h360v50H0z"/>
      <path fill="#f4efdc" d="M34 36h70a9 9 0 0 0-13-9 17 17 0 0 0-32-3 11 11 0 0 0-25 12zM262 26h58a8 8 0 0 0-12-8 14 14 0 0 0-27-2 9 9 0 0 0-19 10z"/>
      <path fill="#8ba9b8" d="M0 122 38 78l24 18 52-66 40 46 26-20 46 52 34-30 40 34 60-26v60H0z"/>
      <path fill="#6d8da2" d="M114 30l40 46 8 48h-34l6-30-14-22zM180 56l46 52 6 24h-34l-8-38zM260 78l40 34 10 20h-34l-6-26zM38 78l24 18 4 30H48l-4-26z"/>
      <path fill="#faf3e0" d="M114 30l-19 24 8-2 5 9 8-8 7 10 6-7 6 6-2-12zM180 56l-13 10 9 2 4 7 5-6 8 4zM260 78l-14 12 9 0 5 7 6-6 9 1z"/>
      <path fill="#7f9a62" d="M0 134q50-22 104-10t104 4 90-14l62 8v118H0z"/>
      <path fill="#667f50" d="M208 128q46-2 90-14l62 8v60q-70 6-152-54z"/>
      <path fill="#b3a24b" d="M0 158q70-14 150 2t210 4v76H0z"/><path fill="#948a3d" d="M150 160q110 18 210 4v76H214q26-44-64-80z"/>
      <path fill="none" stroke="#7d7434" stroke-width="7" stroke-linecap="round" d="M196 128q46 1 66 8 14 7-10 12-54 5-104 11"/>
      <path fill="none" stroke="#e2d5b6" stroke-width="5" stroke-linecap="round" d="M196 126q46 1 66 8 14 7-10 12-54 5-104 11"/>
      <path fill="none" stroke="#7d7434" stroke-width="17" stroke-linecap="round" d="M150 161q-52 8-32 21 42 14 158 13"/>
      <path fill="none" stroke="#e2d5b6" stroke-width="14" stroke-linecap="round" d="M150 158q-52 8-32 21 42 14 158 13"/>
      <path fill="#7d7434" d="M268 184q70 2 74 20 4 20-90 38H90q148-14 160-32 4-10-20-18z"/>
      <path fill="#e2d5b6" d="M268 180q66 4 68 20 2 22-100 40H66q160-14 176-34 6-10-14-18z"/>
      <path fill="#fbf4e2" d="M92 176h5v10h-5zM104 184h5v11h-5zM124 190h5v11h-5zM148 194h5v12h-5zM340 192h7v15h-7zM350 206h8v17h-8z"/>
      <g transform="translate(188 158)"><path fill="#4d4a2a" opacity=".45" d="M2 30h62l8 5H8z"/><path fill="#8b5a33" d="M20-5h26v7H20z"/><path fill="#d8a63e" d="M26-10h12v6H26z"/><path fill="#3a2c2a" d="M16 1h36v2H16z"/>
        <path fill="#c93f2b" d="M0 28V18q2-6 12-7 6-9 16-9h12q9 0 14 9 10 2 10 9v8z"/><path fill="#9e2c22" d="M0 28v-5h64v5zM40 2q9 0 14 9 10 2 10 9v8H52z" opacity=".75"/>
        <path fill="#d9e6df" d="M17 11q5-6 12-6h2v7H16zM34 5h6q7 0 11 7H34z"/><circle cx="14" cy="28" r="6" fill="#33272a"/><circle cx="50" cy="28" r="6" fill="#33272a"/><circle cx="14" cy="28" r="2.4" fill="#d6cdbf"/><circle cx="50" cy="28" r="2.4" fill="#d6cdbf"/><path fill="#f7ecc9" d="M61 17h3v4h-3z"/></g>
      <path fill="#3e5a46" d="M22 178l12-36 12 36zM18 192l16-32 16 32zM52 186l9-28 9 28zM48 198l13-26 13 26z"/><path fill="#2f4639" d="M34 142l12 36h-6l10 14H34zM61 158l9 28h-4l8 12H61z"/>` },

    { titel: 'Zeltplatz', strahl: '#f0dfae', rahmen: '#dfe2df', bild: `
      <path fill="#e9d6a0" d="M0 0h360v240H0z"/><path fill="#f3e6bd" d="M0 0h360v58H0z"/><circle cx="292" cy="44" r="19" fill="#fff8df"/>
      <path fill="#93a777" d="M0 96q24-34 52-20 18-30 48-12 22-22 50 0 30-20 54 4 26-24 58 0 30-22 58 0 24-14 40 6v66H0z"/>
      <path fill="#5f7a55" d="M0 126l16-54 16 40 18-62 20 60 14-34 18 50v20H0zM250 126l14-40 14 30 20-64 20 58 14-36 28 52v10H250z"/>
      <path fill="#4a6348" d="M50 50l20 60 4 26H50zM298 52l20 58 4 26h-24zM16 72l16 40v24H16z"/>
      <path fill="#a8a04a" d="M0 132h360v108H0z"/><path fill="#bdb158" d="M0 132h360v12q-180 18-360 4z"/><path fill="#8d8a3f" d="M0 206q160-22 360-6v40H0z"/>
      <path fill="#6d6a31" opacity=".6" d="M62 196h196l34 12H92z"/>
      <path fill="#e8842c" d="M66 112 124 68h108l28 44v84H66z"/><path fill="#c9651f" d="M216 112l16-44 28 44v84h-44z"/><path fill="#8c4524" d="M66 112 124 68h108l-16 44z"/><path fill="#a85729" d="M66 112 124 68h22l-54 44z"/>
      <path fill="#f6d9a0" d="M66 112h150v6H66z"/><path fill="#5b2f22" d="M96 128h44v68H96z"/><path fill="#e8842c" d="M96 128h16q2 40-16 58z"/><path fill="#f3a64a" d="M140 128h-12q-2 40 12 58z"/>
      <path fill="none" stroke="#f6efd9" stroke-width="1.4" d="M66 114 44 200M260 114l18 84M216 114l-10 90"/><path fill="#5b2f22" d="M42 197h4v7h-4zM276 195h4v7h-4zM204 201h4v7h-4z"/><path fill="#fbeecb" d="M158 130h38v28h-38z"/><path fill="#7d97a0" d="M161 133h32v22h-32z"/><path fill="#b9ccc9" d="M161 133h14l-14 14z"/><path fill="#fbeecb" d="M175 133h3v22h-3z"/>
      <path fill="#d9cfae" d="M270 172h56v6h-56z"/><path fill="#fbf4dc" d="M268 166h60v7h-60z"/><path fill="#8b8576" d="M276 178h4l-6 32h-4zM318 178h4l6 32h-4z"/>
      <path fill="#cf3f2c" d="M282 150h20v16h-20z"/><path fill="#a22e22" d="M294 150h8v16h-8z"/><path fill="#efe6cf" d="M280 147h24v4h-24z"/><path fill="#3f7f86" d="M309 156h9v10h-9z"/>
      <path fill="#7a7467" d="M22 204l4-1 22-34-3-2zM48 206l-4-1-14-32 4-2z"/><path fill="#2f7f8c" d="M10 134l10-3 16 40-10 4zM26 175l28-4 2 7-28 5z"/><path fill="#f3ead2" d="M14 142l10-3 2 6-9 3zM19 155l10-4 3 7-10 3z"/>
      <path fill="none" stroke="#f6efd9" stroke-width="1.6" d="M260 104q40 16 84-6"/><path fill="#f4efe0" d="M276 109l16 4-2 22-15-3z"/><path fill="#cc4a35" d="M298 112h15l1 17h-15z"/><path fill="#5a93a3" d="M320 109l12-4 4 17-13 3z"/>` },

    { titel: 'Wir drei', strahl: '#d5e3df', rahmen: '#f4efe4', kopf: true, bild: `
      <path fill="#86bccb" d="M0 0h360v240H0z"/><path fill="#b2d4d1" d="M0 40h360v60H0z"/><path fill="#dbe4cc" d="M0 72h360v40H0z"/>
      <path fill="#94aebd" d="M0 104 50 62l34 24 40-46 54 56 40-32 44 38 36-24 62 36v30H0z"/><path fill="#7694aa" d="M124 40l54 56 6 20h-38l-10-40zM218 64l44 38 4 14h-32l-6-28zM50 62l34 24 6 28H66z"/><path fill="#fbf4e2" d="M124 40l-14 16 9 0 5 8 6-7 10 3zM218 64l-9 7 8 2 4 5 8-3z"/>
      <path fill="#4f90a0" d="M0 118h360v52H0z"/><path fill="#7fb4b6" d="M0 118h360v7H0zM40 136h90v4H40zM210 146h110v4H210zM150 130h50v3h-50z"/>
      <path fill="#6e8a58" d="M0 112q40-10 86 8l-20 8H0zM360 108q-54-6-96 14l30 6h66z"/>
      <path fill="#c9b98a" d="M0 196h360v44H0z"/><path fill="#a8996d" d="M0 214h360v26H0z"/>
      <path fill="#6b4a35" d="M0 160h360v9H0zM0 184h360v7H0z"/><path fill="#8a6446" d="M0 160h360v3H0zM0 184h360v2H0z"/><path fill="#6b4a35" d="M24 152h9v52h-9zM118 152h9v52h-9zM234 152h9v52h-9zM328 152h9v52h-9z"/>
      <path fill="#5c5138" opacity=".5" d="M66 226h64l16 8H76zM146 226h60l16 8h-66zM246 228h40l14 6h-48z"/>
      <path fill="#4a4a5c" d="M78 160h38l-2 68h-14l-3-46-4 46H80z"/><path fill="#3a3a4b" d="M100 160h16l-2 68h-14z"/><path fill="#e3d3a4" d="M72 100q24-10 50 0l6 38-10 3v24H76v-24l-10-3z"/><path fill="#c4b283" d="M106 97q10 0 16 3l6 38-10 3v24h-14z"/><path fill="#c98f6a" d="M66 138l10 3 4 16 14 2v5H70zM128 138l-10 3-2 18 6 4 8-8z"/>
      <path fill="#c98f6a" d="M90 84h14v16H90z"/><path fill="#6a4632" d="M84 74q13-10 26 0l-1 16H85z"/><path fill="#e8dcb6" d="M76 74q21-7 42 0l-3 5H79zM84 74q1-13 13-13t13 13z"/><path fill="#a5452f" d="M84 70h26v4H84z"/>
      <path fill="#c98f6a" d="M160 186h9v40h-9zM180 186h9v40h-9z"/><path fill="#f3ead6" d="M158 222h13v6h-13zM178 222h13v6h-13z"/><path fill="#c8402f" d="M156 112q18-8 37 0l-2 28 12 54h-57l12-54z"/><path fill="#a02f26" d="M182 109l11 3-2 28 12 54h-20z"/><path fill="#fbf0d8" d="M158 138h33v5h-33z"/>
      <path fill="#c98f6a" d="M156 114l-6 30 12 16 6-3-8-14 4-24zM193 114l8 30-4 18-7-1 2-18-5-22zM168 98h12v14h-12z"/><path fill="#f0b43c" d="M160 86q0-15 14-15t14 15l4 20q-18 8-36 0z"/><path fill="#cf8f2a" d="M178 72q10 3 10 14l4 20-10 3z"/>
      <path fill="#c98f6a" d="M255 200h8v28h-8zM270 200h8v28h-8z"/><path fill="#cf3f2c" d="M253 224h11v5h-11zM269 224h11v5h-11z"/><path fill="#2f6d8c" d="M250 178h32v26h-13l-3-10-3 10h-13z"/><path fill="#f2c443" d="M249 146q17-7 35 0l1 34h-37z"/><path fill="#cc9c2f" d="M274 143l10 3 1 34h-11z"/><path fill="#c98f6a" d="M249 148l-9 16 8 4 5-8zM284 148l9 16-8 4-5-8zM261 134h11v12h-11z"/><path fill="#8a5534" d="M253 126q0-14 14-14t14 14l-2 14q-12 5-24 0z"/><path fill="#6c4029" d="M272 113q9 3 9 13l-2 14-8 2z"/>` },

    { titel: 'Strand', strahl: '#f4e6bf', rahmen: '#cfd6d8', bild: `
      <path fill="#7dc0cd" d="M0 0h360v240H0z"/><path fill="#aad8d6" d="M0 44h360v44H0z"/><path fill="#f5efda" d="M196 30h76a9 9 0 0 0-14-8 18 18 0 0 0-34-3 12 12 0 0 0-28 11z"/>
      <path fill="#2f8f9e" d="M0 86h360v52H0z"/><path fill="#4ea9ae" d="M0 104h360v34H0z"/><path fill="#8fcfc4" d="M0 122q60-8 120 2t120 0 120-2v20H0z"/><path fill="#fbf5e3" d="M0 134q50-8 100 1t110 0 150-3v10H0z"/>
      <path fill="#fbf5e3" d="M112 60l3 24H89zM117 55l17 29h-14z"/><path fill="#a5402d" d="M87 86h50l-7 7H95z"/>
      <path fill="#ecd3a0" d="M0 140q180-10 360 0v100H0z"/><path fill="#dcbd84" d="M0 186q150-22 360-6v60H0z"/><path fill="#caa76d" d="M0 218q130-14 360-2v24H0z"/>
      <path fill="#a98753" opacity=".6" d="M40 198h178l30 13H84z"/>
      <path fill="#2f6f98" d="M34 130l37 6v62l-37-3z"/><path fill="#f7edd4" d="M71 136l37 4v59l-37-1z"/><path fill="#d2452f" d="M108 140l37 2v57h-37z"/><path fill="#f7edd4" d="M145 142l36-1v57l-36 1z"/><path fill="#2f6f98" d="M181 141l36-4v59l-36 2z"/>
      <path fill="#000" opacity=".12" d="M34 176l37 4 37 3h37l36-1 36-4v18l-36 2-36 1h-37l-37-1-37-3z"/><path fill="#8b5f38" d="M31 124h5v78h-5zM69 130h4v73h-4zM106 134h4v70h-4zM143 136h4v69h-4zM179 135h4v68h-4zM215 131h5v70h-5z"/>
      <path fill="#f3e3bd" d="M267 98l5-1 14 112-5 1z"/><path fill="#e8a62e" d="M206 108q22-46 66-46 46 2 66 34-64-8-132 12z"/><path fill="#fbf2da" d="M228 101q10-30 44-39-13 12-16 32zM272 62q24 8 32 29l-23-1q0-18-9-28z"/><path fill="#c5821f" d="M304 91q-8-21-32-29 46 2 66 34-16-4-34-5z"/>
      <path fill="#a98753" opacity=".6" d="M226 206h96l18 10h-90z"/><path fill="#cf4a38" d="M224 196h78l18 14h-84z"/><path fill="#f7edd4" d="M238 196h9l12 14h-9zM262 196h9l13 14h-9zM286 196h8l15 14h-9z"/>
      <circle cx="154" cy="212" r="12" fill="#f7edd4"/><path fill="#d2452f" d="M154 200q9 4 9 12t-9 12q3-12 0-24zM146 203q-6 9 0 18-5-4-4-10 0-6 4-8z"/><path fill="#2f8f9e" d="M96 206h20l-3 18H99z"/><path fill="#246f7c" d="M108 206h8l-3 18h-6z"/><path fill="#e8a62e" d="M94 203h24v4H94z"/>` },

    { titel: 'Hafen', strahl: '#f0d9c4', rahmen: '#f4efe4', bild: `
      <path fill="#8fc0c6" d="M0 0h360v240H0z"/><path fill="#c4dccd" d="M0 54h360v50H0z"/>
      <path fill="#7d9a78" d="M0 104q40-24 92-12 70 4 118 21H0z"/><path fill="#f6eeda" d="M20 84h22v24H20zM48 78h26v30H48zM80 86h22v22H80z"/><path fill="#c4553a" d="M17 84l14-12 14 12zM45 78l16-14 16 14zM77 86l14-11 14 11z"/><path fill="#9c3f2e" d="M31 72l14 12H34zM61 64l16 14H65zM91 75l14 11H94z"/><path fill="#5f7f8a" d="M26 92h5v7h-5zM56 88h6v8h-6zM88 94h5v7h-5z"/>
      <path fill="#f6eeda" d="M128 40h18l5 66h-28z"/><path fill="#cf4330" d="M126.6 58h20.8l1.4 16h-23.6zM124.4 88h25.2l1.2 14h-27.6z"/><path fill="#d9cdb0" d="M140 40h6l5 66h-9z" opacity=".7"/><path fill="#3b3438" d="M125 36h24v5h-24zM130 24h14v12h-14z"/><path fill="#f8d77a" d="M133 26h8v10h-8z"/><path fill="#cf4330" d="M128 24l9-9 9 9z"/>
      <path fill="#2f8293" d="M0 112h360v128H0z"/><path fill="#4c9da5" d="M0 112h360v12H0zM20 142h70v5H20zM120 160h90v5h-90zM10 190h60v6H10zM210 138h80v4h-80z"/>
      <path fill="#1f6373" d="M52 196h170l-12 14H70zM60 218h140v5H60z"/>
      <path fill="#6b4a35" d="M118 78h5v84h-5z"/><path fill="#f2e3bb" d="M126 84l54 66h-54z"/><path fill="#d8c594" d="M150 113l30 37h-26z"/><path fill="#fbf3dd" d="M44 158h186l-20 40H66z"/><path fill="#2d6f96" d="M52 174h170l-12 24H66z"/><path fill="#235878" d="M170 174h52l-12 24h-52z"/><path fill="#cf4330" d="M44 158h186l-3 6H47z"/>
      <path fill="#f6eeda" d="M66 128h42v30H66z"/><path fill="#cf4330" d="M62 122h50v7H62z"/><path fill="#7fa3aa" d="M72 134h12v11H72zM90 134h12v11H90z"/><circle cx="196" cy="182" r="7" fill="#fbf3dd"/><circle cx="196" cy="182" r="3.5" fill="#2d6f96"/>
      <path fill="#eab594" opacity=".35" d="M206 240q-24-70 20-124 44-44 134-40v164z"/><path fill="#e6a685" opacity=".55" d="M218 240q-20-64 20-114 40-40 122-36v150z"/><path fill="#df9874" d="M232 240q-18-60 18-104 38-36 110-32v136z"/><path fill="#cc7f5e" d="M262 240q-8-46 22-78 30-30 76-30v108z" opacity=".6"/><path fill="#efb898" opacity=".7" d="M240 204q-2-36 24-62 24-20 52-24-46 22-58 52-6 18-6 40z"/>` },

    { titel: 'Eisbecher', strahl: '#f6dcc0', rahmen: '#dfe2df', klemmt: true, bild: `
      <path fill="#e8c792" d="M0 0h360v240H0z"/><path fill="#d8ae74" d="M250 0h110v170H250z"/>
      <path fill="#c94a36" d="M0 0h360v30q-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0-15 14-30 0z"/><path fill="#f7ecd2" d="M30 0h30v30q-15 14-30 0zM90 0h30v30q-15 14-30 0zM150 0h30v30q-15 14-30 0zM210 0h30v30q-15 14-30 0zM270 0h30v30q-15 14-30 0zM330 0h30v30q-15 14-30 0z"/><path fill="#7a2c24" opacity=".25" d="M0 0h360v8H0z"/>
      <path fill="#8fb3a6" d="M22 60h70v80H22z"/><path fill="#b7d0bf" d="M22 60h40L22 108z"/><path fill="#f7ecd2" d="M54 60h6v80h-6zM22 96h70v5H22z"/><path fill="#7d5a3e" d="M286 78h44v7h-44zM290 85h6v76h-6zM320 85h6v76h-6zM286 118h44v7h-44z"/>
      <path fill="#f7efdc" d="M0 158h360v82H0z"/><path fill="#6fa3b0" opacity=".75" d="M0 158h36v16H0zM72 158h36v16H72zM144 158h36v16h-36zM216 158h36v16h-36zM288 158h36v16h-36zM36 174h36v20H36zM108 174h36v20h-36zM180 174h36v20h-36zM252 174h36v20h-36zM324 174h36v20h-36zM0 194h36v22H0zM72 194h36v22H72zM144 194h36v22h-36zM216 194h36v22h-36zM288 194h36v22h-36zM36 216h36v24H36zM108 216h36v24h-36zM180 216h36v24h-36zM252 216h36v24h-36zM324 216h36v24h-36z"/>
      <path fill="#5b4a3f" opacity=".28" d="M150 214h70l44 12H170z"/>
      <path fill="#e9b65c" d="M206 34l16 5-22 74-15-5z"/><path fill="#c98f3a" d="M215 37l7 2-22 74-7-2z"/>
      <circle cx="152" cy="92" r="27" fill="#e58f94"/><path fill="#c96c78" d="M160 66a27 27 0 0 1 14 44l-20 2q14-22 6-46z"/><circle cx="202" cy="94" r="26" fill="#f6e2a6"/><path fill="#dfc178" d="M212 70a26 26 0 0 1 12 38l-18 6q14-22 6-44z"/><circle cx="177" cy="76" r="27" fill="#7a4a35"/><path fill="#5d3527" d="M186 51a27 27 0 0 1 12 42l-20 6q18-22 8-48z"/><path fill="#96634a" d="M156 70q4-14 18-16-10 8-12 20z"/>
      <path fill="#fffaf0" d="M152 62q0-12 12-12 4-13 16-10 14-1 13 11 11 2 8 13-24 12-49-2z"/><path fill="#e6dccb" d="M184 40q10 1 9 11 11 2 8 13-8 4-18 4 14-12 1-28z"/><circle cx="176" cy="34" r="9" fill="#c5281f"/><path fill="#8f1a1a" d="M180 26a9 9 0 0 1-3 17q8-7 3-17z"/><circle cx="173" cy="31" r="2.2" fill="#f3a79a"/><path fill="none" stroke="#5d7a3c" stroke-width="2" d="M177 26q2-10 12-13"/>
      <path fill="#cfe2dc" opacity=".92" d="M116 98h122q-4 50-46 62h-30q-42-12-46-62z"/><path fill="#e58f94" d="M126 104h52v46h-16q-30-10-36-46z"/><path fill="#f6e2a6" d="M178 104h50q-6 36-36 46h-14z"/><path fill="#a9c4c0" opacity=".55" d="M206 98h32q-4 50-46 62h-12q26-24 26-62z"/><path fill="#fff" opacity=".7" d="M128 106h8q2 24 14 36-18-10-22-36z"/><path fill="#eef5ee" d="M112 95h130v6H112z"/>
      <path fill="#cfe2dc" d="M170 160h14l3 40h-20z"/><path fill="#a9c4c0" d="M178 160h6l3 40h-8z"/><path fill="#e2eee8" d="M142 212q0-13 35-13t35 13q0 5-35 5t-35-5z"/><path fill="#b3ccc7" d="M184 199q28 2 28 13 0 5-35 5 20-4 7-18z"/>
      <path fill="#b9b2ab" d="M240 206l66-12 1 4-66 13z"/><path fill="#d9d3cb" d="M302 192q18-8 26-2 2 8-22 11z"/>` },

    { titel: 'Seilbahn', strahl: '#d9e5e0', rahmen: '#f4efe4', bild: `
      <path fill="#6fb1c4" d="M0 0h360v240H0z"/><path fill="#97cbd0" d="M0 60h360v60H0z"/><path fill="#cfe0cf" d="M0 104h360v50H0z"/>
      <path fill="#91adbf" d="M0 150 52 96l28 22 58-78 48 60 34-28 60 66 30-26 50 40v40H0z"/><path fill="#7090a8" d="M138 40l48 60 8 56h-44l8-52zM220 72l60 66 4 20h-46l-6-46zM52 96l28 22 6 38H64z"/><path fill="#fbf4e2" d="M138 40l-26 35 10-2 5 10 11-9 8 12 9-9 9 6zM220 72l-13 11 9 2 5 9 7-6 10 5zM52 96l-13 14 9 0 5 7 8-4z"/>
      <path fill="#6f8f63" d="M0 176q80-34 170-4t190-20v88H0z"/><path fill="#577650" d="M170 172q100 30 190-20v88H220q10-40-50-68z"/>
      <path fill="#36523f" d="M6 222l16-56 16 56zM34 232l14-48 14 48zM300 226l18-64 18 64zM328 238l16-54 16 54zM274 236l13-42 13 42zM66 240l12-36 12 36z"/><path fill="#294034" d="M22 166l16 56H22zM48 184l14 48H48zM318 162l18 64h-18zM344 184l16 54h-16zM287 194l13 42h-13z"/>
      <path fill="none" stroke="#3b3a44" stroke-width="2.2" d="M0 92Q160 70 360 12"/><path fill="none" stroke="#55535c" stroke-width="1.4" d="M0 100Q160 78 360 20"/>
      <path fill="#3b3a44" d="M150 68l44-9 2 7-44 9zM168 68h7l3 26h-8z"/><circle cx="158" cy="69" r="5" fill="#8c8790"/><circle cx="188" cy="62.5" r="5" fill="#8c8790"/>
      <path fill="#d2452f" d="M124 100q0-10 10-10h78q10 0 10 10v52q0 14-14 14h-70q-14 0-14-14z"/><path fill="#a63325" d="M196 90h16q10 0 10 10v52q0 14-14 14h-20q12-6 12-20z"/><path fill="#f7ecd2" d="M124 142h98v7h-98z"/><path fill="#e8785c" d="M134 90h78q6 0 8 4H126q2-4 8-4z"/>
      <path fill="#bfe0df" d="M132 104h24v30h-24zM161 104h24v30h-24zM190 104h24v30h-24z"/><path fill="#8dbdc2" d="M190 104h24v30h-24z"/><path fill="#3b3438" d="M139 134v-9q0-4 4-4t4 4v9zM168 134v-12q0-5 5-5t5 5v12zM197 134v-10q0-4 4-4t4 4v10z"/><circle cx="143" cy="117" r="4" fill="#4d3b38"/><circle cx="173" cy="113" r="4.5" fill="#4d3b38"/><circle cx="201" cy="116" r="4" fill="#4d3b38"/>` },

    { titel: 'Abends', strahl: '#f7b978', rahmen: '#cfd6d8', bild: `
      <path fill="#6d4a6b" d="M0 0h360v240H0z"/><path fill="#9c5568" d="M0 26h360v96H0z"/><path fill="#cf6a55" d="M0 50h360v72H0z"/><path fill="#ea8a47" d="M0 72h360v50H0z"/><path fill="#f6b259" d="M0 94h360v30H0z"/>
      <path fill="#b65f61" d="M30 40h90l18 5H12zM210 32h110l24 5H190z"/><path fill="#e58a5a" d="M60 62h120l14 4H40zM236 58h84l12 4H220z"/>
      <circle cx="214" cy="104" r="25" fill="#fff0bd"/><path fill="#5b3a56" d="M0 112q40-20 84-8t70 8h206v12H0z"/><path fill="#6f4560" d="M360 100q-60-8-104 14l104 10z"/>
      <path fill="#c96a50" d="M0 122h360v118H0z"/><path fill="#a5535c" d="M0 144h360v96H0z"/><path fill="#7c4460" d="M0 178h360v62H0z"/><path fill="#583453" d="M0 210h360v30H0z"/>
      <path fill="#ffe2a0" d="M184 126h60v4h-60zM192 134h44v4h-44zM178 142h70v4h-70zM196 151h38v4h-38zM186 161h54v4h-54zM200 172h30v4h-30zM190 184h46v4h-46zM204 198h22v3h-22z"/><path fill="#ea9a5c" d="M20 134h60v3H20zM96 150h50v3H96zM280 140h60v3h-60zM270 160h44v3h-44zM30 168h46v3H30z"/>
      <path fill="#33203a" d="M0 178h142v8H0zM14 186h7v34h-7zM56 186h7v34h-7zM98 186h7v34h-7zM130 186h7v34h-7z"/><path fill="#54344f" d="M0 178h142v2.5H0z"/>
      <path fill="#33203a" d="M92 178v-16q1-8 9-8t10 8l1 12 12 2v4l-2 12h-4l1-10H92z"/><circle cx="101" cy="147" r="7" fill="#33203a"/><path fill="#33203a" d="M66 178v-15q1-9 10-9 8 0 10 8l12-2 1 3-12 5v8l14 1v3l-2 11h-4l1-10H66z"/><path fill="#33203a" d="M68 146q0-8 8-8t8 8l1 9H67z"/>
      <path fill="#33203a" d="M262 190h70q-6 13-18 13h-36q-12 0-16-13zM292 190l-4-16 3-1 6 17zM306 190q-1-14 7-15 8 1 7 15z"/><circle cx="313" cy="170" r="5" fill="#33203a"/><path fill="none" stroke="#33203a" stroke-width="2.5" d="M318 178l28 20"/><path fill="#7c4460" d="M268 206h56v3h-56z"/>
      <path fill="#2a1a31" d="M0 240v-34q6 10 8 34zM10 240q-2-30 8-46-4 20-1 46zM22 240q0-26 14-38-8 16-7 38zM340 240q0-34-10-46 16 14 17 46zM352 240q-2-30 8-44v44z"/>` }
  ];
  const LEER = DIAS.length;                       // Fach nach dem letzten Dia
  const zuf = (a, b) => a + Math.random() * (b - a), grenze = (x, a, b) => Math.min(b, Math.max(a, x));
  const weich = x => 0.5 - 0.5 * Math.cos(Math.PI * grenze(x, 0, 1)), teil = (s, [a, b]) => (s - a) / (b - a);

  /* Ein Wechsel ist eine Umdrehung der Welle, etwa eine Sekunde. */
  const Z = { kupplung: 0.03, zu: 0.05, raus: [0.07, 0.34], magazin: 0.345, rast: [0.42, 0.475, 0.53], rein: [0.59, 0.85], buehne: 0.86, auf: 0.9, ende: 1.02 };

  /* ---------- Klang ---------- */
  const lager = new WeakMap();
  /* Dichte Folgen kleiner Schläge (Getriebe, Lüfterflattern) als gerechneter Puffer statt hundert Knoten. */
  function koerner(ctx, name, dauer, rate, tau, freq, streu) {
    const l = lager.get(ctx) || lager.set(ctx, {}).get(ctx); if (l[name]) return l[name];
    const sr = ctx.sampleRate, n = Math.floor(sr * dauer), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), m = Math.floor(sr * tau * 6);
    for (let z = 0; z < dauer * rate; z++) {
      const o = Math.floor((z + zuf(-0.12, 0.12) * streu) / rate * sr), p = 1 - streu * Math.random(), w = 2 * Math.PI * freq * zuf(0.93, 1.07) / sr; let r = 0;
      for (let i = 0; i < m; i++) { r += 0.45 * (Math.random() * 2 - 1 - r); d[((o + i) % n + n) % n] += p * Math.exp(-i / (sr * tau)) * (0.55 * Math.sin(w * i) + 0.6 * r); }
    }
    return (l[name] = b);
  }
  const filter = (k, typ, freq, q = 0.7) => { const f = k.ctx.createBiquadFilter(); f.type = typ; f.frequency.value = freq; f.Q.value = q; return f; };
  const regler = (k, wert, ziel) => { const g = k.ctx.createGain(); g.gain.value = wert; if (ziel) g.connect(ziel); return g; };
  /* Mechanik sitzt im Blechgehäuse und steht im Wohnzimmer. */
  function mechanik(k) { const m = regler(k, 0.62, k.aus); m.connect(k.hall('gehaeuse', 0.2)); m.connect(k.hall('zimmer', 0.1)); return m; }

  function luefter(k, t, sofort) {
    const c = k.ctx, HZ = 46, werte = [], quellen = [], start = (q, o = 0) => { k.merke(q); q.start(t, o); quellen.push(q); return q; };
    const hoch = (p, von, nach, tau) => { p.value = sofort ? nach : von; p.setValueAtTime(sofort ? nach : von, t); if (!sofort) p.setTargetAtTime(nach, t + 0.02, tau); werte.push([p, von, nach]); };
    /* Brummen: Der Motor hängt am Wechselstrom, sein Blech zittert mit 100 Hz und Vielfachen davon. */
    const re = new Float32Array(13), im = new Float32Array(13); [[1, 0.25], [2, 1], [3, 0.1], [4, 0.6], [6, 0.42], [8, 0.2], [10, 0.13], [12, 0.06]].forEach(([i, a]) => { re[i] = a * Math.cos(i * 1.9); im[i] = a * Math.sin(i * 1.9); });
    const netz = k.merke(c.createOscillator()), brumm = regler(k, 0, k.aus); netz.setPeriodicWave(c.createPeriodicWave(re, im, { disableNormalization: true })); netz.frequency.value = 50; netz.connect(brumm); netz.start(t); quellen.push(netz);
    brumm.gain.setValueAtTime(0, t); brumm.gain.linearRampToValueAtTime(sofort ? 0.038 : 0.085, t + 0.03); if (!sofort) brumm.gain.setTargetAtTime(0.038, t + 0.12, 0.35);
    /* Luft: Rauschen, dessen Farbe mit der Drehzahl steigt. */
    const luft = k.rauschen('rosa'), band = filter(k, 'bandpass', 640, 0.55), oben = filter(k, 'lowpass', 3600), flatter = regler(k, 1), pegel = regler(k, 0, k.aus); quellen.push(luft); luft.start(t, zuf(0, 3));
    luft.connect(band).connect(oben).connect(flatter).connect(pegel); hoch(band.frequency, 130, 640, 0.42); hoch(pegel.gain, 0.0001, 0.2, 0.5);
    /* Unwucht: Die Luft wird im Takt der Drehung lauter und leiser, dazu ein langsames Wandern. */
    const dreh = k.merke(c.createOscillator()), tief = filter(k, 'lowpass', 260), rumpf = regler(k, 0, k.aus); dreh.type = 'sawtooth'; hoch(dreh.frequency, 5, HZ, 0.42); hoch(rumpf.gain, 0.0001, 0.03, 0.4); dreh.connect(regler(k, 0.22, flatter.gain)); dreh.connect(tief).connect(rumpf); dreh.start(t); quellen.push(dreh);
    for (const [f, a] of [[0.63, 0.07], [2.35, 0.05]]) { const o = k.merke(c.createOscillator()); o.frequency.value = f; o.connect(regler(k, a, flatter.gain)); o.start(t); quellen.push(o); }
    /* Sieben Flügel streichen am Gitter vorbei. */
    const blatt = k.merke(c.createOscillator()), blattP = regler(k, 0, k.aus); blatt.type = 'triangle'; hoch(blatt.frequency, 35, HZ * 7, 0.42); hoch(blattP.gain, 0.0001, 0.008, 0.6); blatt.connect(blattP); blatt.start(t); quellen.push(blatt);
    /* Ein loses Blech flattert leise mit. */
    const klapper = c.createBufferSource(), klP = regler(k, 0, k.aus), klF = filter(k, 'bandpass', 1500, 0.8); klapper.buffer = koerner(c, 'flattern', 1.5, HZ, 0.0022, 1300, 0.9); klapper.loop = true; hoch(klapper.playbackRate, 0.12, 1, 0.42); hoch(klP.gain, 0.0001, 0.05, 0.4); start(klapper); klapper.connect(klF).connect(klP);
    const zuTempo = [dreh.frequency, blatt.frequency, klapper.playbackRate, band.frequency];
    return {
      /* Beim Wechsel hängt die Mechanik am selben Motor: Er wird etwas langsamer, der Magnet brummt mit. */
      last(ab, dauer) { for (const [p, , n] of werte) if (zuTempo.includes(p)) { p.setTargetAtTime(n * 0.93, ab, 0.05); p.setTargetAtTime(n, ab + dauer, 0.12); } brumm.gain.setTargetAtTime(0.06, ab, 0.008); brumm.gain.setTargetAtTime(0.038, ab + dauer, 0.012); },
      stop(ab, kurz) { const x = kurz ? 0.16 : 1; brumm.gain.cancelScheduledValues(ab); brumm.gain.setTargetAtTime(0, ab, 0.018);
        for (const [p, v] of werte) { p.cancelScheduledValues(ab); p.setTargetAtTime(zuTempo.includes(p) ? v * 0.4 : 0, ab, (zuTempo.includes(p) ? 0.85 : 0.55) * x); }
        quellen.forEach(q => q.stop(ab + (kurz ? 0.6 : 3.4))); }
    };
  }

  function reibung(k, m, t, d, von, nach, pegel) {
    const r = k.rauschen('rosa'), f = filter(k, 'bandpass', von, 0.9), g = regler(k, 0, m), n = 32, kurve = new Float32Array(n);
    for (let i = 1; i < n - 1; i++) kurve[i] = pegel * Math.pow(Math.sin(Math.PI * i / (n - 1)), 0.5) * zuf(0.4, 1);
    f.frequency.setValueAtTime(von, t); f.frequency.exponentialRampToValueAtTime(nach, t + d); g.gain.setValueCurveAtTime(kurve, t, d);
    r.connect(f).connect(g); r.start(t, zuf(0, 3)); r.stop(t + d + 0.03);
  }
  function getriebe(k, m, t, d, pegel, tempo = 1) {
    const q = k.merke(k.ctx.createBufferSource()), g = regler(k, 0, m), f = filter(k, 'bandpass', 900, 0.6); q.buffer = koerner(k.ctx, 'getriebe', 1.3, 88, 0.0028, 820, 0.45); q.loop = true;
    q.playbackRate.setValueAtTime(0.8 * tempo, t); q.playbackRate.linearRampToValueAtTime(tempo, t + 0.06); g.gain.linearRampToValueAtTime(0, t); g.gain.linearRampToValueAtTime(pegel, t + 0.03); g.gain.setValueAtTime(pegel, t + d - 0.04); g.gain.linearRampToValueAtTime(0, t + d);
    q.connect(f).connect(g); q.start(t, zuf(0, 1)); q.stop(t + d + 0.02);
  }
  const klang = {
    taste(k, t, runter) { const v = zuf(0.94, 1.06) * (runter ? 1 : 1.18), p = runter ? 1 : 0.6; k.stoss({ t, dauer: 0.005, freq: 3100 * v, q: 0.9, pegel: 0.3 * p }); k.koerper({ t, pegel: 0.3 * p, moden: [[640 * v, 0.4, 0.02], [1480 * v, 0.5, 0.014], [2650 * v, 0.3, 0.01]] }); },
    schalter(k, t, an) { const m = mechanik(k), v = an ? 1 : 0.88; k.stoss({ t, dauer: 0.006, freq: 1700 * v, q: 0.7, pegel: 0.3, ziel: m }); k.koerper({ t: t + 0.009, pegel: 0.55, moden: [[235 * v, 0.7, 0.05], [610 * v, 0.6, 0.035], [1320 * v, 0.45, 0.025], [2380 * v, 0.25, 0.015]], ziel: m }); k.stoss({ t: t + 0.009, dauer: 0.009, freq: 2500 * v, q: 0.7, pegel: 0.42, ziel: m }); },
    magnet(k, m, t, an) { const p = an ? 1 : 0.55; k.stoss({ t, dauer: 0.012, freq: 780, q: 0.7, pegel: 0.34 * p, ziel: m }); k.koerper({ t, pegel: 0.42 * p, moden: [[128, 0.9, 0.06], [262, 0.6, 0.05], [560, 0.45, 0.03], [1150, 0.25, 0.018]], ziel: m }); },
    magazin(k, m, t, p = 1) { const v = zuf(0.95, 1.05); k.stoss({ t, dauer: 0.011, freq: 2200 * v, q: 0.7, pegel: 0.5 * p, ziel: m }); k.koerper({ t, pegel: 0.55 * p, moden: [[305 * v, 0.6, 0.05], [690 * v, 0.65, 0.04], [1240 * v, 0.45, 0.028], [2150 * v, 0.3, 0.018], [3300 * v, 0.14, 0.012]], ziel: m }); },
    ratsche(k, m, t, p = 1) { const v = zuf(0.94, 1.06); k.stoss({ t, dauer: 0.004, freq: 2900 * v, q: 1.1, pegel: 0.36 * p, ziel: m }); k.koerper({ t, pegel: 0.3 * p, moden: [[880 * v, 0.5, 0.018], [1720 * v, 0.5, 0.012], [3050 * v, 0.25, 0.008]], ziel: m }); },
    buehne(k, m, t, p = 1) { const v = zuf(0.96, 1.04); k.stoss({ t, dauer: 0.016, freq: 1600 * v, q: 0.6, pegel: 0.55 * p, ziel: m }); k.koerper({ t, pegel: 0.75 * p, moden: [[168 * v, 0.8, 0.08], [428 * v, 0.55, 0.06], [905 * v, 0.5, 0.05], [1730 * v, 0.35, 0.045], [2860 * v, 0.2, 0.035], [4120 * v, 0.08, 0.025]], ziel: m }); k.stoss({ t: t + 0.021, dauer: 0.006, freq: 2100 * v, q: 1, pegel: 0.18 * p, ziel: m }); },
    blech(k, t, p) { const v = zuf(0.78, 1.3); k.stoss({ t, dauer: 0.0025, freq: 3400 * v, q: 1.2, pegel: 0.3 * p }); k.koerper({ t, pegel: 0.42 * p, moden: [[690 * v, 0.3, 0.035], [1480 * v, 0.5, 0.06], [2670 * v, 0.45, 0.04], [4050 * v, 0.2, 0.022]], ziel: mechanik(k) }); },
    drehring(k, t) { k.stoss({ t, dauer: 0.05, freq: zuf(700, 1000), q: 1.2, art: 'rosa', pegel: 0.1, an: 0.012 }); }
  };
  /* Der ganze Wechsel. alt/neu: steckt im Fach ein Dia? hand: ohne Motor. klemmt: bleibt auf halbem Weg stecken. */
  function wechselKlang(k, t, { alt = true, neu = true, hand = false, klemmt = false, schritt = true } = {}) {
    const m = mechanik(k), [r0, r1] = Z.raus, [h0, h1] = Z.rein;
    if (!hand) { klang.magnet(k, m, t + Z.kupplung, true); getriebe(k, m, t + 0.05, r1 - 0.02, 0.2); getriebe(k, m, t + Z.rast[0], 0.14, 0.13, 1.1); getriebe(k, m, t + h0 - 0.02, h1 - h0 + 0.03, 0.18, 0.94); klang.magnet(k, m, t + Z.ende, false); }
    k.stoss({ t: t + Z.zu, dauer: 0.004, freq: 3600, q: 1.4, pegel: 0.1, ziel: m });
    reibung(k, m, t + r0, r1 - r0, 1000, 1900, alt ? 0.5 : 0.16); klang.magazin(k, m, t + Z.magazin, alt ? 1 : 0.55);
    if (schritt) Z.rast.forEach((z, i) => klang.ratsche(k, m, t + z + zuf(-0.003, 0.003), [0.65, 0.8, 1.15][i]));
    if (klemmt) { reibung(k, m, t + h0, 0.17, 1900, 1300, 0.55); klang.magazin(k, m, t + 0.77, 0.6); for (let i = 0; i < 7; i++) klang.ratsche(k, m, t + 0.8 + i * 0.034 + zuf(-0.004, 0.004), 0.75 - i * 0.08); return; }
    reibung(k, m, t + h0, h1 - h0, 1900, 950, neu ? 0.52 : 0.16); klang.buehne(k, m, t + Z.buehne, neu ? zuf(0.92, 1.05) : 0.6);
    k.stoss({ t: t + Z.auf, dauer: 0.004, freq: 3300, q: 1.4, pegel: 0.09, ziel: m });
  }

  /* ---------- Zeichnung ---------- */
  const H = '#c3bdbf', HO = '#ddd8d6', HS = '#a49da2', HL = '#f4f0ec', D = '#241d29', DO = '#3b3341', DS = '#17121b', DL = '#61566a';
  const WEG = 68, FACH = 4;                       // Weg des Schiebers und Fachabstand in Zeichnungseinheiten
  const wippe = (x, id, name) => `<g class="wippe" data-w="${id}" role="switch" tabindex="0" aria-checked="false" aria-label="${name}"><rect x="${id === 'lampe' ? 177 : 111}" y="56" width="66" height="76" fill="transparent"/>
    <text x="${x + 28}" y="76" text-anchor="middle">${name}</text><rect x="${x + 1}" y="82" width="54" height="38" rx="5" fill="#0f0b12"/>
    <g class="aus"><path fill="#7b7084" d="M${x + 4} 89q0-4 4-4h40q4 0 4 4v13H${x + 4}z"/><path fill="#453b4c" d="M${x + 4} 102h48v11q0 4-4 4H${x + 8}q-4 0-4-4z"/><path fill="#a096a8" d="M${x + 6} 85h44v2H${x + 6}z"/><circle cx="${x + 28}" cy="94" r="4" fill="#4a2a1c"/></g>
    <g class="an"><path fill="#352c3b" d="M${x + 4} 89q0-4 4-4h40q4 0 4 4v13H${x + 4}z"/><path fill="#8b8094" d="M${x + 4} 102h48v11q0 4-4 4H${x + 8}q-4 0-4-4z"/><path fill="#b7adbe" d="M${x + 4} 101h48v2H${x + 4}z"/><circle cx="${x + 28}" cy="94" r="4" fill="#ffa52e"/></g></g>`;
  const schlitze = (x, y, b, h, n, ab, kl = '') => Array.from({ length: n }, (_, i) => `<path fill="${HL}" opacity=".7" d="M${x} ${y + i * ab + h}h${b}v1.6h-${b}z"/><rect class="${kl}" x="${x}" y="${y + i * ab}" width="${b}" height="${h}" rx="${Math.min(2, h / 2)}" fill="${D}"/>`).join('');

  const PROJEKTOR = `
    <g clip-path="url(#diaprojektor-hinten)"><g class="objektiv" role="slider" tabindex="0" aria-label="Objektiv, Schärfe" aria-valuemin="0" aria-valuemax="100"><rect x="242" y="-62" width="84" height="70" fill="transparent"/>
      <circle cx="290" cy="-27" r="29" fill="${D}"/><path fill="${DO}" d="M261-27a29 29 0 0 1 29-29v3a26 26 0 0 0-26 26z"/><path fill="${D}" d="M261-27h58V2h-58z"/><path fill="${DS}" d="M306-51a29 29 0 0 1 13 24V2h-13z"/>
      <circle cx="290" cy="-11" r="38" fill="#4c4254"/><path fill="${DS}" d="M306-45.5a38 38 0 0 1 22 34.5V2h-22z"/><path class="riffel" fill="none" stroke="#85798f" stroke-width="2.6"/><path class="marke" fill="none" stroke="#ff8a3c" stroke-width="4"/>
      <circle cx="290" cy="4" r="37" fill="${DO}"/><path fill="${DL}" d="M253 4a37 37 0 0 1 37-37v2.5A34.5 34.5 0 0 0 255.5 4z"/><path fill="${D}" d="M290-33a37 37 0 0 1 37 37h-15a30 30 0 0 0-22-30z"/><circle cx="290" cy="10" r="27" fill="${DS}"/></g></g>
    <path fill="#000" opacity=".22" d="M8 154H404l44 12H34z"/>
    <path fill="${DO}" d="M320 66h78l6 52h-84z"/><path fill="${DS}" d="M320 66h78l1 8h-79z"/>
    <path fill="${DS}" d="M22 148h42v10H22zM256 148h42v10h-42zM352 148h34v10h-34z"/>
    <path fill="${HO}" d="M10 0h310v52H0z"/><path fill="${HL}" d="M10 0h3L3 52H0z"/><path fill="${HS}" d="M296 0h24v52h-28z" opacity=".55"/>
    <path fill="${HS}" d="M44 16h116l3 20H41z"/><path fill="${D}" d="M52 14h100q5 0 5 5v6q0 5-5 5H52q-5 0-5-5v-6q0-5 5-5z"/><path fill="${DL}" d="M52 14h100l2 2.5H50z"/>
    <path fill="${DS}" d="M254 7h66v17h-66z"/><path fill="${HL}" d="M254 24h66v2h-66z"/>${schlitze(200, 12, 40, 4, 3, 10, 'glut')}${schlitze(258, 32, 54, 3.5, 2, 9, 'glut')}
    <path fill="${H}" d="M0 52h320v82H0z"/><path fill="${HS}" d="M306 52h14v82H0v-7h298z"/><path fill="${HL}" d="M0 50.5h320V53H0zM0 52h2.5v80H0z"/>
    <path fill="${D}" d="M0 132h320v14q0 6-6 6H6q-6 0-6-6z"/><path fill="${DS}" d="M0 144h320v2q0 6-6 6H6q-6 0-6-6z"/><path fill="${DL}" d="M0 132h320v2H0z"/>
    <circle cx="62" cy="91" r="37" fill="${HS}"/><path fill="${HL}" d="M88.2 117.2a37 37 0 0 0 0-52.4l1.7-1.7a39.4 39.4 0 0 1 0 55.8z" opacity=".8"/><circle cx="62" cy="91" r="34.5" fill="${DS}"/>
    <g clip-path="url(#diaprojektor-rund)"><g transform="translate(62 91)"><g class="fluegel">${Array.from({ length: 7 }, (_, i) => `<path fill="${i % 2 ? '#6b6075' : '#7a6e84'}" transform="rotate(${i * 360 / 7})" d="M-4-8Q-12-22 2-33 14-32 13-28 6-18 5-8z"/>`).join('')}</g><circle r="10" fill="#8f8498"/><path fill="#6b6075" d="M0-10a10 10 0 0 1 0 20q6-10 0-20z"/></g>
      ${[62, 72, 82, 92, 102, 112, 122].map(y => `<path fill="${H}" d="M26 ${y - 1.5}h72v4H26z"/><path fill="${HL}" d="M26 ${y - 1.5}h72v1.3H26z"/>`).join('')}</g>
    <rect x="112" y="60" width="130" height="66" rx="7" fill="${D}"/><path fill="${DS}" d="M236 60q6 1 6 7v52q0 7-7 7H119q-6 0-7-5h119q5 0 5-6z"/><path fill="${DL}" d="M119 60h116l2 2.2H117z"/>
    ${wippe(120, 'luefter', 'Lüfter')}${wippe(179, 'lampe', 'Lampe')}
    ${schlitze(254, 63, 46, 5, 6, 10.5, 'glut')}
    <circle cx="11" cy="142" r="3" fill="#8c8293"/><circle cx="309" cy="142" r="3" fill="#8c8293"/><path fill="${DS}" d="M9 141.3h4v1.5H9zM307 141.3h4v1.5h-4z"/><rect x="122" y="138" width="62" height="8" rx="1.5" fill="#8c8293"/><path fill="${D}" d="M126 140h34v1.5h-34zM126 143h48v1.3h-48z"/>
    <rect x="276" y="136" width="22" height="13" rx="3" fill="${DS}"/><rect x="279" y="138" width="16" height="13" rx="2" fill="${DL}"/>
    <path fill="${D}" d="M320 117h84v29q0 6-6 6h-78z"/><path fill="${DS}" d="M390 117h14v29q0 6-6 6h-78v-7h64q6 0 6-6z"/><path fill="${DL}" d="M320 116.5h84v2.2h-84z"/>
    <g class="magazin" role="slider" tabindex="0" aria-orientation="vertical" aria-label="Magazin von Hand verschieben" aria-valuemin="1" aria-valuemax="${LEER + 1}">
      <path fill="#000" opacity=".3" d="M330 91h62l8 10h-66z"/><path fill="${DS}" d="M326-62h64v86h-64z"/>${Array.from({ length: 20 }, (_, i) => `<path fill="${DO}" d="M330 ${18 - i * FACH}h56v2h-56z"/>`).join('')}
      ${DIAS.map((d, i) => `<rect class="fach" x="330" y="${17.5 - i * FACH}" width="56" height="2.8" fill="${d.rahmen}"/>`).join('')}
      <path fill="#75697f" d="M326-64h64v3h-64zM326-62h4v86h-4z"/><path fill="${DL}" d="M386-62h4v86h-4z"/>
      <path fill="#51475a" d="M326 23h64v68h-64z"/><path fill="${DO}" d="M381 23h9v68h-64v-6h50q5 0 5-5z"/><path fill="#9b8fa5" d="M326 22h64v2.5h-64z"/>
      <path fill="#efe3c5" d="M331 34h50v29h-50z"/><path fill="#d3c49e" d="M331 60h50v3h-50z"/><path fill="#c2452e" d="M331 34h50v4h-50z"/><text class="etikett" x="356" y="56" text-anchor="middle">Urlaub</text><path fill="${DS}" d="M344 71h24q4 0 4 4t-4 4h-24q-4 0-4-4t4-4z"/>
      <rect x="320" y="-40" width="80" height="132" fill="transparent"/></g>
    <rect class="dia-kante" x="262" y="17.5" width="56" height="2.8"/>
    <g clip-path="url(#diaprojektor-rechts)"><g class="schieber"><path fill="#b5aebb" d="M230 7h166v7H230z"/><path fill="#f1edf3" d="M230 7h166v2.2H230z"/><path fill="#7d7485" d="M230 12.2h162v1.8H230z"/><path fill="${D}" d="M392 3h9q3 0 3 3v62q0 3-3 3h-9z"/><path fill="${DL}" d="M392 3h9q2 0 3 2h-12zM392 3h2.2v68H392z"/><path fill="${DL}" d="M396 26h6v2h-6zM396 33h6v2h-6zM396 40h6v2h-6zM396 47h6v2h-6z"/></g></g>
    <g class="raumlicht" fill="#fff3d2"><path opacity=".5" d="M10 0h240l-6 12H8z"/><path opacity=".35" d="M326 23h64v5h-64z"/></g>`;

  const knopf = (x, r) => `<g class="druck" data-r="${r}" role="button" tabindex="0" aria-label="${r > 0 ? 'Nächstes Dia' : 'Voriges Dia'}"><rect x="${x - 4}" y="-6" width="70" height="56" fill="transparent"/><rect x="${x}" y="6" width="62" height="37" rx="7" fill="#0f0b12"/>
    <g class="kappe"><rect x="${x + 2}" y="8" width="58" height="33" rx="6" fill="${r > 0 ? '#a93c1e' : HS}"/><rect x="${x + 2}" y="8" width="58" height="29" rx="6" fill="${r > 0 ? '#e85d31' : H}"/><path fill="${r > 0 ? '#ff9a70' : HL}" d="M${x + 7} 8h48q3 0 4.5 2.3H${x + 2.5}Q${x + 4} 8 ${x + 7} 8z"/><path fill="${r > 0 ? '#3b130b' : D}" d="M${x + 31 - 8 * r} 13.5v18l${17 * r}-9z"/></g></g>`;
  const FERN = `<path fill="#000" opacity=".22" d="M8 56h138l26 9H34z"/><rect y="8" width="150" height="54" rx="11" fill="${DS}"/><rect width="150" height="51" rx="11" fill="${DO}"/><path fill="${D}" d="M139 0q11 0 11 11v29q0 11-11 11H11Q2 51 0 43h128q12 0 12-12V0z"/><path fill="${DL}" d="M11 0h128q5 0 8 3H3q3-3 8-3z"/>${knopf(10, -1)}${knopf(78, 1)}`;

  const KASTEN = `<path fill="#000" opacity=".22" d="M6 584h96l30 10H28z"/><path fill="#d59a3d" d="M8 440h92l4 12H4z"/><path fill="#b67c2b" d="M4 452h100v138H4z"/><path fill="#8f5d1f" d="M97 452h7v138H4v-6h87q6 0 6-6z"/><path fill="#eab965" d="M4 451h100v2.2H4z"/>
    <path fill="#efe3c5" d="M9 460h88v120H9z"/><path fill="#d3c49e" d="M9 577h88v3H9z"/>${DIAS.map((_, i) => `<path fill="#b9a67a" d="M14 ${476.5 + i * 14.4}h78v.8H14z"/>`).join('')}
    <g class="liste">${DIAS.map((d, i) => `<text x="19" y="${474 + i * 14.4}">${i + 1} ${d.klemmt ? 'Eis (hakt)' : d.titel}</text>`).join('')}</g><path class="zeiger" fill="#c2452e" d="M9 464.5l7 5-7 5z"/>`;

  /* Zwei Anordnungen: breit, und schmal für das Telefon mit der Fernbedienung vor dem Gerät. */
  const LAGEN = {
    breit:  { b: 740, h: 600, tuch: [112, 5, 516, 345], bild: [125, 13, 490, 327], x: 110, y: 444.6, m: 0.92, fern: 'translate(588 529)', kabel: 'M375 582c18 14 50 11 88 9s70 4 128-24' },
    schmal: { b: 324, h: 478, tuch: [2, 3, 320, 217], bild: [9, 9, 306, 204], x: 1, y: 299, m: 0.68, fern: 'translate(80 412) scale(1.06)', kabel: 'M196 400c4 18 60 2 76 14s4 26-34 26' }
  };
  const STAUB = Array.from({ length: 10 }, () => ({ u: Math.random(), v: Math.random(), w: zuf(0.4, 1), p: zuf(0, 6), r: zuf(0.8, 1.7) }));

  const MINI = `<svg viewBox="0 0 240 200" aria-hidden="true"><path fill="#fff6da" d="M14 66 62 118v26l-48 30z"/><path fill="#ffe9ae" d="M14 66 62 118v12l-48-10z"/>
    <path fill="#000" opacity=".22" d="M84 193h132l18 7H96z"/><path fill="${DS}" d="M96 186h26v14H96zM186 186h26v14h-26z"/>
    <path fill="${D}" d="M58 112h34v38H58z"/><path fill="${DS}" d="M58 138h34v12H58z"/><path fill="${DL}" d="M58 112h34v3H58z"/><path fill="${DO}" d="M70 106h16v50H70z"/><path fill="#85798f" d="M73 106h2v50h-2zM78 106h2v50h-2zM83 106h2v50h-2z"/><path fill="#bfe0df" d="M54 115h5v32h-5z"/>
    <path fill="${HO}" d="M94 82h132l6 12H88z"/><path fill="${H}" d="M88 94h144v68H88z"/><path fill="${HS}" d="M222 94h10v68H88v-8h134z"/><path fill="${HL}" d="M88 93h144v3H88zM88 94h3v68h-3z"/>
    <path fill="${D}" d="M176 103h40v5h-40zM176 113h40v5h-40zM176 123h40v5h-40z"/><circle cx="112" cy="114" r="11" fill="${D}"/><circle cx="112" cy="114" r="5" fill="#e85d31"/>
    <path fill="${D}" d="M80 162h158v20q0 6-6 6H86q-6 0-6-6z"/><path fill="${DS}" d="M80 178h158v4q0 6-6 6H86q-6 0-6-6z"/>
    ${Array.from({ length: 13 }, (_, i) => `<path fill="${i % 3 ? '#fbf6ea' : '#cfd6d8'}" d="M${98 + i * 9.6} 131h6.4v34h-6.4z"/><path fill="#a49da2" d="M${102.4 + i * 9.6} 131h2v34h-2z"/>`).join('')}
    <path fill="#51475a" d="M92 146h134v28H92z"/><path fill="${DO}" d="M92 166h134v8H92z"/><path fill="#9b8fa5" d="M92 145h134v2.5H92z"/></svg>`;

  /* ---------- Exponat ---------- */
  Museum.exponat({
    id: 'diaprojektor', name: 'Diaprojektor',
    zeit: 'In Wohnzimmern von den 1950ern bis in die frühen 2000er',
    bedienung: 'Schalte Lüfter und Lampe ein und dreh am Objektiv, bis das Bild scharf ist. Mit der Fernbedienung oder am Magazin wechselst du die Dias; klemmt eines, drück noch einmal.',
    schild: {
      was: 'Nach dem Urlaub wurde das Wohnzimmer dunkel gemacht, und die Gäste sahen sich die Reise Bild für Bild an. 1955 kam aus Nürnberg einer der ersten halbautomatischen Projektoren mit Magazin für zu Hause, später gab es die Fernbedienung dazu. Steckte ein Dia falsch herum, musste jemand aufstehen.',
      ende: 'Die Fotografie wurde digital, und andere Projektoren brachten das Bild an die Wand. Der Nürnberger Hersteller, der etwa vier Millionen Geräte verkauft hatte, stellte 2000 vorläufig den Betrieb ein. Kodak baute nur noch bis 2004 Diaprojektoren.',
      klang: 'Ein einziger Motor kühlt die heiße Lampe, brummt im Takt des Stromnetzes und treibt bei dieser Bauart auch den Wechsler an. Auf Tastendruck kuppelt ein Elektromagnet eine Welle ein, die sich genau einmal dreht: Das Dia reibt heraus und klackt ins Magazin, das Magazin ratscht ein Fach weiter, das nächste Dia schlägt an der Bildbühne an. Das dauert etwa eine Sekunde. Nach dem Ausschalten tickt das Blech, weil es beim Abkühlen schrumpft.'
    },
    quellen: [
      { titel: 'Revierpassagen: „Lang lebe das Lichtbild“, über Diaabende und das Klicken des Projektors (2011)', url: 'https://www.revierpassagen.de/366/lang-lebe-das-lichtbild/20110426_1042?print=pdf' },
      { titel: 'Wikipedia (englisch): Carl Braun Camera-Werk, Magazinprojektoren seit 1955', url: 'https://en.wikipedia.org/wiki/Carl_Braun_Camera-Werk' },
      { titel: 'Patent AT 211069: Diaprojektor, dessen Lüftermotor über eine Magnetkupplung den Wechsler antreibt (1958)', url: 'https://patents.google.com/patent/AT211069B/de' },
      { titel: 'Imaging Resource: Kodak to stop selling slide projectors (2003)', url: 'https://www.imaging-resource.com/news/kodak-to-stop-selling-slide-projectors/' },
      { titel: 'Kodak Ektapro, Bedienungsanleitung (englisch), technische Daten: ein Diawechsel dauert 1 Sekunde', url: 'https://www.manualsdir.com/manuals/158597/kodak-ektapro.html?page=12' },
      { titel: 'Macwelt: Dia-Abend, über das gegenseitige Zeigen der Reisedias und ihr Ende durch die Digitaltechnik', url: 'https://www.macwelt.de/article/1421109/adventsgewinnspiel-20-12-dia-abend-fruher-war-mehr-analog.html' }
    ],
    mini: MINI,

    probe(k, t) {
      const l = luefter(k, t, true);
      klang.taste(k, t + 0.14, true); klang.taste(k, t + 0.25, false); wechselKlang(k, t + 0.14); l.last(t + 0.18, 0.96);
      klang.taste(k, t + 1.42, true); klang.taste(k, t + 1.54, false); wechselKlang(k, t + 1.42); l.last(t + 1.46, 0.96);
      l.stop(t + 2.6, true); return 3;
    },

    aufbau(buehne, k) {
      buehne.innerHTML = `<div class="saal">
        <svg class="wand" aria-hidden="true"><defs><linearGradient id="diaprojektor-tuch" x1="0" y1="0" x2="1" y2="1"><stop offset=".5" stop-color="#5b4a65"/><stop offset=".5" stop-color="#524259"/></linearGradient></defs><g class="tuch"></g></svg>
        <div class="wurf"><div class="blende"><svg class="dia" viewBox="0 0 360 240" preserveAspectRatio="none" role="img" aria-label="Projiziertes Dia">
          <defs><clipPath id="diaprojektor-buehne"><path d="M8 0H352q8 0 8 8l-4 224q0 8-8 8H12q-8 0-8-8L0 8q0-8 8-8z"/></clipPath><radialGradient id="diaprojektor-mitte" cx=".5" cy=".5" r=".72"><stop offset="0" stop-color="#fff6d8" stop-opacity=".22"/><stop offset="1" stop-color="#1a0d18" stop-opacity=".1"/></radialGradient></defs>
          <g clip-path="url(#diaprojektor-buehne)"><path fill="#fffdf3" d="M0 0h360v240H0z"/><g class="schub"><path fill="#140c14" fill-rule="evenodd" d="M-70-70h500v380H-70zM3 3v234h354V3z"/><g class="bild"></g></g><path class="mitte" fill="url(#diaprojektor-mitte)" d="M0 0h360v240H0z"/>
            <path fill="none" stroke="#2a1c22" stroke-width=".9" opacity=".55" d="M330 0q-6 12 2 20t-4 17"/><path fill="#2a1c22" opacity=".45" d="M58 34h1.6v1.6h-1.6zM246 201h2v1.4h-2zM121 176h1.3v1.3h-1.3zM301 88h1.5v1.5h-1.5z"/></g></svg></div></div>
        <svg class="geraet" role="group" aria-label="Diaprojektor mit Kabelfernbedienung"><defs>
          <clipPath id="diaprojektor-hinten"><path d="M240-70h90V1h-90z"/></clipPath><clipPath id="diaprojektor-rund"><circle cx="62" cy="91" r="34.5"/></clipPath><clipPath id="diaprojektor-rechts"><path d="M320-20h180v120H320z"/></clipPath></defs>
          <g class="tisch"><path fill="#6a4331" d="M-18 390h360v78H-18z"/><path fill="#5a3728" d="M-18 404h360v5H-18zM-18 431h360v4H-18zM40 455h302v4H40z"/><path fill="#8d5c43" d="M-18 390h360v2.5H-18z"/><path fill="#3d241c" d="M-18 467h360v11H-18z"/><path fill="#a06d50" d="M-18 466h360v2.2H-18z"/></g>
          <g class="strahl"><path class="aussen"/><path class="innen"/><g class="staub">${STAUB.map(s => `<circle r="${s.r.toFixed(1)}"/>`).join('')}</g></g>
          <g class="kasten">${KASTEN}</g><g class="projektor">${PROJEKTOR}</g><path class="kabel tiefe"/><path class="kabel"/><g class="fern">${FERN}</g></svg>
        <p class="leise" aria-live="polite"></p></div>`;
      const $ = s => buehne.querySelector(s), saal = $('.saal'), geraet = $('.geraet'), ruhig = matchMedia('(prefers-reduced-motion:reduce)');
      const wurf = $('.wurf'), blende = $('.blende'), schub = $('.schub'), bild = $('.bild'), strahl = $('.strahl'), raumlicht = $('.raumlicht'), ansage = $('.leise');
      const objektiv = $('.objektiv'), riffel = $('.riffel'), marke = $('.marke'), schieber = $('.schieber'), kante = $('.dia-kante'), magazin = $('.magazin'), fluegel = $('.fluegel'), zeiger = $('.zeiger');
      const faecher = [...buehne.querySelectorAll('.fach')], zeilen = [...buehne.querySelectorAll('.liste text')], wippen = { luefter: $('[data-w=luefter]'), lampe: $('[data-w=lampe]') }, tasten = [...buehne.querySelectorAll('.druck')], punkte = [...buehne.querySelectorAll('.staub circle')];

      const SCHARF = 64;
      /* pos: Fach an der Bildbühne. arm 0..1: Schieber drin/draußen. dia 0..1: Dia in der Bühne/im Magazin. mag: Stellung des Magazins. */
      const S = { luefter: false, lampe: false, pos: 0, ziel: 0, fokus: 26, arm: 0, dia: 0, mag: 0, offen: 1, kipp: 0, laeuft: false, klemmt: false, geloest: false, warte: 0, hand: null, glut: 0 };
      const fan = { n: 0, w: 0, lauf: false }; let motor = null, lage = null, gezeigt = -1, abkuehlen = null;

      /* ----- Anzeige ----- */
      function einrichten() {
        const l = buehne.clientWidth <= 480 ? LAGEN.schmal : LAGEN.breit; if (l === lage) return; lage = l;
        const schmal = l === LAGEN.schmal, [tx, ty, tb, th] = l.tuch, [bx, by, bb, bh] = l.bild;
        saal.classList.toggle('schmal', schmal); for (const s of [$('.wand'), geraet]) s.setAttribute('viewBox', `0 0 ${l.b} ${l.h}`);
        const hof = (r, o) => `<rect x="${tx - r}" y="${ty - r}" width="${tb + 2 * r}" height="${th + 2 * r}" rx="${r}" opacity="${o}"/>`;
        $('.tuch').innerHTML = `<g class="hof" fill="#ffeccb">${schmal ? hof(9, 0.09) + hof(18, 0.06) : hof(16, 0.09) + hof(38, 0.06)}</g><path fill="#17111b" d="M${tx} ${ty}h${tb}v${th}h${-tb}z"/><path fill="url(#diaprojektor-tuch)" d="M${tx + 7} ${ty + 5}h${tb - 14}v${th - 12}h${14 - tb}z"/><path class="abglanz" fill="#ffe9c4" d="M${tx + 7} ${ty + 5}h${tb - 14}v${th - 12}h${14 - tb}z"/>
          <rect x="${tx - (schmal ? 2 : 7)}" y="${ty - 5}" width="${tb + (schmal ? 4 : 14)}" height="10" rx="4" fill="#3b2f42"/><rect x="${tx - (schmal ? 0 : 5)}" y="${ty - 5}" width="${tb + (schmal ? 0 : 10)}" height="2.2" rx="1" fill="#6d5d77"/><rect x="${tx - 1}" y="${ty + th - 4}" width="${tb + 2}" height="6" rx="3" fill="#3b2f42"/><rect x="${tx}" y="${ty + th - 4}" width="${tb}" height="1.8" rx=".9" fill="#6d5d77"/>`;
        Object.assign(wurf.style, { left: bx / l.b * 100 + '%', top: by / l.h * 100 + '%', width: bb / l.b * 100 + '%', height: bh / l.h * 100 + '%' });
        $('.projektor').setAttribute('transform', `translate(${l.x} ${l.y}) scale(${l.m})`); $('.fern').setAttribute('transform', l.fern); buehne.querySelectorAll('.kabel').forEach(p => p.setAttribute('d', l.kabel));
        const lx = l.x + 290 * l.m, ly = l.y - 34 * l.m, r = 27 * l.m, u = by + bh, li = bx + bb * 0.011, re = bx + bb * 0.989;
        $('.aussen').setAttribute('d', `M${lx - r} ${ly}L${li} ${u}H${re}L${lx + r} ${ly}z`); $('.innen').setAttribute('d', `M${lx - r * 0.7} ${ly}L${li + bb * 0.17} ${u}H${re - bb * 0.17}L${lx + r * 0.7} ${ly}z`);
        l.strahl = { lx, ly, r, u, li, re }; staub(0); schaerfe();
      }
      function staub(d) {
        const { lx, ly, r, u, li, re } = lage.strahl;
        punkte.forEach((p, i) => { const s = STAUB[i]; s.u = (s.u + d * 0.035 * s.w) % 1; s.p += d * s.w; const h = 0.12 + 0.86 * s.u, q = grenze(s.v + 0.03 * Math.sin(s.p), 0.02, 0.98), a = lx - r + (li - lx + r) * h, b = lx + r + (re - lx - r) * h;
          p.setAttribute('cx', (a + (b - a) * q).toFixed(1)); p.setAttribute('cy', (ly + (u - ly) * h).toFixed(1)); p.style.opacity = (Math.sin(Math.PI * s.u) * 0.8).toFixed(2); });
      }
      const name = i => i >= LEER ? 'leeres Fach' : `Dia ${i + 1}, ${DIAS[i].titel}${DIAS[i].kopf ? ', steht auf dem Kopf' : ''}`;
      function diaZeigen(i) {
        if (i === gezeigt) return; gezeigt = i; const d = DIAS[i];
        bild.innerHTML = d ? `<g${d.kopf ? ' transform="rotate(180 180 120)"' : ''}>${d.bild}</g>` : ''; schub.style.display = d ? '' : 'none'; $('.mitte').style.display = d ? '' : 'none';
        saal.style.setProperty('--strahl', d ? d.strahl : '#fffbe8'); kante.setAttribute('fill', d ? d.rahmen : 'none'); $('.dia').setAttribute('aria-label', d ? 'Projiziertes Dia: ' + name(i) : 'Weißes Licht ohne Dia');
      }
      function licht() {
        const hell = S.lampe ? S.offen * (gezeigt >= LEER ? 1 : 0.62) : 0;
        blende.style.opacity = S.offen; strahl.style.opacity = hell; raumlicht.style.opacity = hell; $('.abglanz').style.opacity = hell * (gezeigt >= LEER ? 0.5 : 0.2); $('.hof').style.opacity = hell * hell;
      }
      function zeigen() {
        const o = Math.round(S.pos), da = S.pos < LEER; diaZeigen(S.pos);
        schieber.setAttribute('transform', `translate(${(S.arm * WEG).toFixed(1)} 0)`); magazin.setAttribute('transform', `translate(0 ${(S.mag * FACH).toFixed(2)})`);
        const unterwegs = da && S.dia < 0.999; kante.style.display = unterwegs ? '' : 'none'; kante.setAttribute('transform', `translate(${(S.dia * WEG).toFixed(1)} 0)`); faecher.forEach((f, i) => { f.style.display = i === o && unterwegs ? 'none' : ''; });
        /* Das Objektiv dreht das Bild um: Geht das Dia nach rechts ins Magazin, wandert das Bild nach links. */
        schub.setAttribute('transform', `translate(${(-S.dia * 520).toFixed(1)} 0) rotate(${S.kipp.toFixed(2)} 180 120)`); licht();
      }
      function stand() {
        magazin.setAttribute('aria-valuenow', S.pos + 1); magazin.setAttribute('aria-valuetext', name(S.pos)); zeilen.forEach((z, i) => z.classList.toggle('jetzt', i === S.pos));
        zeiger.style.display = S.pos < LEER ? '' : 'none'; zeiger.setAttribute('transform', `translate(0 ${(Math.min(S.pos, LEER - 1) * 14.4 + 2).toFixed(1)})`);
      }
      const sagen = t => { ansage.textContent = t; };
      function schaerfe() {
        const ab = Math.abs(S.fokus - SCHARF), u = ab < 2 ? 0 : (ab - 1.5) * 0.034, p = [], drehung = S.fokus * 1.5;
        wurf.style.filter = u ? `blur(${u.toFixed(2)}cqw)` : 'none';
        for (let i = 0; i < 40; i++) { const g = ((i * 9 + drehung) % 360 + 360) % 360, a = (g > 180 ? g - 360 : g) * Math.PI / 180; if (Math.abs(a) < 1.45) { const x = 290 + 37 * Math.sin(a), c = 37 * Math.cos(a); p.push(`M${x.toFixed(1)} ${(3 - c).toFixed(1)}v-13`); } }
        riffel.setAttribute('d', p.join('')); const m = grenze((S.fokus - 50) * 1.5, -80, 80) * Math.PI / 180, x = 290 + 37 * Math.sin(m), c = 37 * Math.cos(m); marke.setAttribute('d', `M${x.toFixed(1)} ${(3 - c).toFixed(1)}v-14`);
        objektiv.setAttribute('aria-valuenow', Math.round(S.fokus)); objektiv.setAttribute('aria-valuetext', ab < 2 ? 'scharf' : ab < 12 ? 'fast scharf' : 'unscharf');
      }

      /* ----- Lüfter und Lampe ----- */
      function drehen() {
        if (fan.lauf || ruhig.matches) return; fan.lauf = true;
        k.bild((s, d) => { d = Math.min(d, 0.05); const z = S.luefter ? 1 : 0; fan.n += (z - fan.n) * (1 - Math.exp(-d / (z ? 0.42 : 0.85)));
          fan.w = (fan.w + fan.n * d * (S.laeuft && !S.hand ? 700 : 760)) % 360; fluegel.setAttribute('transform', `rotate(${fan.w.toFixed(1)})`); if (S.lampe) staub(d);
          if (!z && fan.n < 0.012) { fan.lauf = false; fan.n = 0; return false; } });
      }
      function wippen_() { for (const w in wippen) wippen[w].setAttribute('aria-checked', S[w]); saal.classList.toggle('an', S.lampe); }
      function knacken(n, pause) { let i = 0; const los = () => { klang.blech(k, k.jetzt + 0.01, zuf(0.45, 1) * (1 - 0.5 * i / n)); if (++i < n) abkuehlen = k.nach(pause(i), los); }; abkuehlen = k.nach(pause(0), los); }
      function schalte(w) {
        const an = !S[w], t = k.jetzt + 0.01; klang.schalter(k, t, an);
        const vorher = S.lampe; if (w === 'luefter') { S.luefter = an; if (!an) S.lampe = false; } else { S.lampe = an; if (an) S.luefter = true; }
        if (S.luefter && !motor) { motor = luefter(k, t + 0.02); drehen(); } else if (!S.luefter && motor) { motor.stop(t + 0.02); motor = null; }
        if (S.lampe !== vorher && abkuehlen) abkuehlen = abkuehlen();
        if (S.lampe && !vorher) { S.glut = performance.now(); knacken(3, () => zuf(0.7, 1.8)); }
        if (!S.lampe && vorher) { const warm = Math.min(1, 0.4 + (performance.now() - S.glut) / 12000); knacken(Math.round(8 + 9 * warm), i => 0.2 * Math.pow(1.17, i) * zuf(0.5, 1.7) + (i ? 0 : 0.35)); }
        if (!S.luefter && S.klemmt) S.warte = 0;
        wippen_(); licht(); sagen(S.lampe ? 'Lampe an. ' + name(S.pos) : S.luefter ? 'Lüfter läuft, Lampe aus' : 'Projektor aus');
      }

      /* ----- Der Wechsel ----- */
      function fertig(text) { S.laeuft = false; stand(); sagen(text); const w = S.warte; S.warte = 0; if (w) wechseln(w); }
      function wechseln(richtung, hand = false) {
        if (S.hand) return; if (S.laeuft) { if (!hand) S.warte = richtung; return; }
        if (S.klemmt) { if (hand || S.luefter) loesen(hand); return; }
        if (!hand && !S.luefter) return;                       // ohne laufenden Motor bewegt sich nichts
        const von = S.pos, nach = grenze(von + richtung, 0, LEER), t = k.jetzt + 0.01, klemmt = !hand && nach > von && !!DIAS[nach]?.klemmt && !S.geloest;
        if (!nach) S.geloest = false; S.laeuft = true; S.ziel = nach;
        wechselKlang(k, t, { alt: von < LEER, neu: nach < LEER, hand, klemmt, schritt: nach !== von }); if (!hand) motor?.last(t + Z.kupplung, Z.ende - Z.kupplung);
        k.bild(s => {
          const [r0, r1, r2] = Z.rast, d = nach - von, wackel = ruhig.matches ? 0 : 0.18;
          S.arm = s < Z.rein[0] ? weich(teil(s, Z.raus)) : 1 - weich(teil(s, Z.rein)); S.dia = S.arm;
          if (s >= r0 && S.pos !== nach) S.pos = nach;
          S.mag = von + d * (s < r0 ? 0 : s < r1 ? 0.45 * teil(s, [r0, r1]) : s < r2 ? 0.45 + 0.55 * teil(s, [r1, r2]) : 1 + wackel * Math.exp(-(s - r2) * 26) * Math.sin((s - r2) * 70));
          S.offen = s < Z.zu ? 1 : s < Z.auf ? 0 : 1;
          if (klemmt && s >= 0.76) { const z = ruhig.matches ? 0 : Math.max(0, 1 - (s - 0.76) / 0.28); S.arm = S.dia = 0.3 + 0.02 * z * Math.sin(s * 185); S.kipp = -2.6; S.offen = 1; if (s >= Z.ende) { S.klemmt = true; zeigen(); fertig(name(nach) + ' klemmt. Noch einmal drücken.'); return false; } }
          else if (s >= Z.ende) { S.arm = S.dia = 0; S.mag = nach; zeigen(); fertig(name(nach)); return false; }
          zeigen();
        });
        stand();
      }
      /* Ein verkantetes Dia: Der Schieber nimmt noch einmal Anlauf. Die Blende steht dabei offen. */
      function loesen(hand) {
        S.laeuft = true; S.klemmt = false; S.geloest = true; const t = k.jetzt + 0.01, m = mechanik(k);
        if (!hand) { klang.magnet(k, m, t + 0.03, true); getriebe(k, m, t + 0.05, 0.36, 0.2); klang.magnet(k, m, t + 0.52, false); motor?.last(t + 0.03, 0.48); }
        reibung(k, m, t + 0.05, 0.11, 1100, 1500, 0.4); reibung(k, m, t + 0.19, 0.2, 2100, 1000, 0.75); klang.buehne(k, m, t + 0.4, 1.1);
        k.bild(s => { S.arm = S.dia = s < 0.18 ? 0.3 + 0.16 * weich(teil(s, [0.05, 0.17])) : 0.46 * (1 - weich(teil(s, [0.19, 0.4]))); S.kipp = -2.6 * (1 - weich(teil(s, [0.2, 0.4]))); if (s >= 0.54) { S.arm = S.dia = S.kipp = 0; zeigen(); fertig(name(S.pos)); return false; } zeigen(); });
      }

      /* ----- Bedienung ----- */
      function drueckbar(el, runter, hoch) {
        let zu = false, zeiger = -1e4; const los = () => { if (!zu) return; zu = false; el.classList.remove('gedrueckt'); hoch?.(); }, an = () => { if (zu) return; zu = true; el.classList.add('gedrueckt'); runter(); };
        el.addEventListener('pointerdown', e => { if (e.button) return; zeiger = performance.now(); try { el.setPointerCapture(e.pointerId); } catch {} an(); });
        for (const a of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) el.addEventListener(a, los);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!e.repeat) an(); } }); el.addEventListener('keyup', los);
        el.addEventListener('click', e => { if (!e.detail && performance.now() - zeiger > 900) { an(); los(); } });        // Vorlesehilfen klicken ohne Zeiger
        return { an, los };
      }
      drueckbar(wippen.luefter, () => schalte('luefter')); drueckbar(wippen.lampe, () => schalte('lampe'));
      const griffe = tasten.map(el => { const r = +el.dataset.r; return drueckbar(el, () => { klang.taste(k, k.jetzt + 0.01, true); wechseln(r); }, () => klang.taste(k, k.jetzt + 0.005, false)); });

      let letzterTon = 0;
      function fokus(v) { const n = grenze(v, 0, 100); if (n === S.fokus) return; S.fokus = n; schaerfe(); if (Math.abs(n - letzterTon) > 3.5) { letzterTon = n; klang.drehring(k, k.jetzt + 0.005); } }
      const zug = (el, start, weiter, ende) => { let id = null, x = 0, y = 0;
        el.addEventListener('pointerdown', e => { if (e.button || id !== null || start() === false) return; id = e.pointerId; x = e.clientX; y = e.clientY; try { el.setPointerCapture(id); } catch {} });
        el.addEventListener('pointermove', e => { if (e.pointerId === id) weiter(e.clientX - x, e.clientY - y); });
        for (const a of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(a, e => { if (e.pointerId === id) { id = null; ende(); } }); };
      let f0 = 0; zug(objektiv, () => { f0 = S.fokus; objektiv.classList.add('gedrueckt'); }, dx => fokus(f0 + dx * 0.4), () => objektiv.classList.remove('gedrueckt'));
      objektiv.addEventListener('keydown', e => { const s = { ArrowRight: 2, ArrowUp: 2, ArrowLeft: -2, ArrowDown: -2, PageUp: 10, PageDown: -10 }[e.key]; if (s) { e.preventDefault(); fokus(S.fokus + s); } });

      /* Magazin von Hand: Schieber herausziehen, Fach für Fach rasten lassen, Dia wieder hineindrücken. */
      zug(magazin, () => {
        if (S.laeuft || S.hand) return false; const h = S.hand = { von: S.pos, a: S.arm, drin: false, los: false }, t = k.jetzt + 0.01, m = mechanik(k), da = S.pos < LEER; S.klemmt = false; S.geloest = true; S.kipp = 0; magazin.classList.add('gedrueckt');
        reibung(k, m, t, 0.17, 1000, 1900, da ? 0.5 : 0.16); klang.magazin(k, m, t + 0.18, da ? 1 : 0.5);
        k.bild(s => { if (S.hand !== h) return false; S.arm = S.dia = h.a + (1 - h.a) * weich(s / 0.18); S.offen = s < 0.02 ? 1 : 0; zeigen(); if (s >= 0.18) { h.drin = true; if (h.los) hineindruecken(h); return false; } });
      }, (dx, dy) => { const h = S.hand; if (!h?.drin) return; const n = grenze(h.von + Math.round(dy / 13), 0, LEER); if (n === S.pos) return;
        const m = mechanik(k), t = k.jetzt + 0.005, ab = S.mag; for (let i = 0; i < Math.abs(n - S.pos); i++) klang.ratsche(k, m, t + i * 0.035, 0.95); S.pos = S.ziel = n; stand();
        h.gleiten?.(); h.gleiten = k.bild(s => { S.mag = ab + (n - ab) * Math.min(1, s / 0.06); zeigen(); return s < 0.06; });
      }, () => { magazin.classList.remove('gedrueckt'); const h = S.hand; if (h) { h.los = true; if (h.drin) hineindruecken(h); } });
      function hineindruecken(h) {
        const t = k.jetzt + 0.01, m = mechanik(k), da = S.pos < LEER; h.gleiten?.(); S.mag = S.pos; S.laeuft = true;
        reibung(k, m, t, 0.18, 1900, 950, da ? 0.52 : 0.16); klang.buehne(k, m, t + 0.19, da ? 0.95 : 0.55);
        k.bild(s => { S.arm = S.dia = 1 - weich(s / 0.19); S.offen = s < 0.21 ? 0 : 1; zeigen(); if (s >= 0.22) { S.arm = S.dia = 0; S.offen = 1; S.hand = null; zeigen(); fertig(name(S.pos)); return false; } });
      }
      magazin.addEventListener('keydown', e => { const r = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (r) { e.preventDefault(); if (!e.repeat) wechseln(r, true); } });

      einrichten(); new ResizeObserver(einrichten).observe(buehne); wippen_(); zeigen(); stand();

      return {
        async vorfuehren() {
          const drueck = async i => { griffe[i].an(); await k.warte(0.12); griffe[i].los(); };
          Object.assign(S, { pos: 0, ziel: 0, mag: 0, geloest: false }); fokus(26); zeigen(); stand();
          await k.warte(0.25); schalte('luefter'); await k.warte(0.8); schalte('lampe'); await k.warte(0.8);
          await new Promise(r => k.bild(s => { fokus(26 + (SCHARF + 7 - 26) * weich(s / 0.9) - 7 * weich((s - 0.95) / 0.4)); if (s > 1.4) { r(); return false; } }));
          await k.warte(0.5); await drueck(1); await k.warte(1.7); await drueck(1); await k.warte(2.2); await drueck(1); await k.warte(1.9);
          schalte('lampe'); await k.warte(0.4); schalte('luefter'); await k.warte(2);
        },
        ruhe() {
          motor = null; abkuehlen = null; fan.lauf = false; fan.n = 0; S.warte = 0;
          if (S.laeuft) S.pos = S.ziel; Object.assign(S, { luefter: false, lampe: false, arm: 0, dia: 0, kipp: 0, offen: 1, mag: S.pos, laeuft: false, klemmt: false, hand: null });
          buehne.querySelectorAll('.gedrueckt').forEach(e => e.classList.remove('gedrueckt')); wippen_(); zeigen(); stand();
        }
      };
    }
  });
})();
