// Shared product data.
// Jab backend chal raha ho to PRODUCTS-START aur PRODUCTS-END ke beech ka hissa admin panel ke products se badal jaata hai.
// Bina backend ke (sirf Live Server) ye neeche wale sample products dikhte hain.
const categories = {
  shirts: 'Shirts', tshirts: 'T-Shirts', bottomwear: 'Bottomwear',
  ethnic: 'Ethnic Wear', suits: 'Suits & Blazers', winter: 'Winter Wear', active: 'Activewear'
};

// Har category ke andar ke styles (homepage ke tiles aur shop ke Style filter yahin se aate hain)
const styles = {
  shirts: ['Formal Shirts', 'Casual Shirts', 'Oversized Shirts', 'Linen Shirts', 'Printed Shirts', 'Checked Shirts', 'Denim Shirts'],
  tshirts: ['Basic T-Shirts', 'Oversized T-Shirts', 'Polo T-Shirts', 'Graphic T-Shirts', 'Printed T-Shirts', 'Henley T-Shirts', 'Full Sleeve T-Shirts'],
  bottomwear: ['Slim Fit Jeans', 'Straight Fit Jeans', 'Baggy Jeans', 'Formal Trousers', 'Chinos', 'Cargo Pants', 'Joggers', 'Shorts'],
  ethnic: ['Casual Kurtas', 'Festive Kurtas', 'Kurta Sets', 'Nehru Jackets', 'Sherwanis', 'Indo-Western Sets', 'Pathani Suits'],
  suits: ['Formal Suits', 'Slim Fit Blazers', 'Casual Blazers', 'Double-Breasted Suits', 'Tuxedos'],
  winter: ['Hoodies', 'Sweatshirts', 'Sweaters', 'Bomber Jackets', 'Puffer Jackets', 'Leather Jackets', 'Cardigans'],
  active: ['Gym T-Shirts', 'Sports Shorts', 'Track Pants', 'Tracksuits', 'Compression Wear']
};

const ALL_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];

// Har product mein 'style' wahi likho jo upar 'styles' list mein hai.
// Har product ki photos badalne ke liye us product mein ye line jodo:
//   images: ['images/tee-front.jpg', 'images/tee-back.jpg', 'images/tee-side.jpg', 'images/tee-close.jpg']
// Photos ka number 1 se 6 tak kuch bhi ho sakta hai. 'images' na likho to p<id>-1.jpg se p<id>-4.jpg dhundega.
// PRODUCTS-START
const products = [
  { id: 1,  name: 'Linen Shirt',       cat: 'shirts', style: 'Linen Shirts', colours: [{ name: 'White', hex: '#f4f1ea' }, { name: 'Sky Blue', hex: '#9fc3e0' }, { name: 'Olive', hex: '#6b7a4b' }],     price: 1499, sizes: ['S','M','L','XL'],        fabric: '100% linen',        desc: 'A breathable linen shirt with a relaxed fit. Easy to dress up or down.' },
  { id: 2,  name: 'Denim Shirt',       cat: 'shirts', style: 'Denim Shirts', colours: [{ name: 'Light Wash', hex: '#9db7d2' }, { name: 'Dark Wash', hex: '#2f4a6b' }],     price: 1799, sizes: ['M','L','XL'],            fabric: 'Washed cotton denim', desc: 'Soft washed denim shirt that works as a layer or on its own.' },
  { id: 3,  name: 'Oversized T-Shirt', cat: 'tshirts', style: 'Oversized T-Shirts', colours: [{ name: 'White', hex: '#f4f1ea' }, { name: 'Black', hex: '#1b1d21' }, { name: 'Sand', hex: '#cdbd9f' }],    price: 899,  sizes: ['S','M','L','XL','XXL'], fabric: '240 GSM cotton',    desc: 'Heavy cotton tee with a dropped shoulder and boxy oversized fit.' },
  { id: 4,  name: 'Polo T-Shirt',      cat: 'tshirts', style: 'Polo T-Shirts', colours: [{ name: 'Navy', hex: '#1f2f4f' }, { name: 'Maroon', hex: '#6b1f2a' }, { name: 'White', hex: '#f4f1ea' }],    price: 999,  sizes: ['S','M','L'],            fabric: 'Cotton pique',      desc: 'Classic polo in textured pique cotton with a ribbed collar.' },
  { id: 5,  name: 'Cargo Pants',       cat: 'bottomwear', style: 'Cargo Pants', colours: [{ name: 'Olive', hex: '#5d6342' }, { name: 'Khaki', hex: '#b4a27a' }, { name: 'Black', hex: '#1b1d21' }], price: 1799, sizes: ['M','L','XL'],            fabric: 'Cotton twill',      desc: 'Straight-fit cargo pants with six pockets and an adjustable hem.' },
  { id: 6,  name: 'Slim Fit Jeans',    cat: 'bottomwear', style: 'Slim Fit Jeans', colours: [{ name: 'Indigo', hex: '#2a3f66' }, { name: 'Black', hex: '#1b1d21' }, { name: 'Grey', hex: '#7a7f87' }], price: 1999, sizes: ['S','M','L','XL'],        fabric: 'Stretch denim',     desc: 'Slim fit jeans in stretch denim that moves with you all day.' },
  { id: 7,  name: 'Kurta Set',         cat: 'ethnic', style: 'Kurta Sets', colours: [{ name: 'Cream', hex: '#efe4cd' }, { name: 'Maroon', hex: '#6b1f2a' }, { name: 'Teal', hex: '#1f6f6b' }],     price: 2499, sizes: ['M','L','XL','XXL'],     fabric: 'Cotton blend',      desc: 'Kurta with matching pyjama, made for festive days and family functions.' },
  { id: 8,  name: 'Nehru Jacket',      cat: 'ethnic', style: 'Nehru Jackets', colours: [{ name: 'Black', hex: '#1b1d21' }, { name: 'Navy', hex: '#1f2f4f' }],     price: 3299, sizes: ['M','L','XL'],            fabric: 'Textured blend',    desc: 'A sleeveless Nehru jacket that lifts any kurta.' },
  { id: 9,  name: 'Classic Blazer',    cat: 'suits', style: 'Slim Fit Blazers', colours: [{ name: 'Charcoal', hex: '#3b3f46' }, { name: 'Navy', hex: '#1f2f4f' }],      price: 4499, sizes: ['M','L','XL'],            fabric: 'Poly-viscose',      desc: 'A single-breasted blazer with a clean structured shoulder.' },
  { id: 10, name: 'Hoodie',            cat: 'winter', style: 'Hoodies', colours: [{ name: 'Black', hex: '#1b1d21' }, { name: 'Grey Melange', hex: '#9a9fa6' }, { name: 'Forest', hex: '#2d4a3a' }],     price: 1699, sizes: ['S','M','L','XL','XXL'], fabric: 'Fleece-lined cotton', desc: 'A heavy fleece hoodie with a roomy hood and kangaroo pocket.' },
  { id: 11, name: 'Bomber Jacket',     cat: 'winter', style: 'Bomber Jackets', colours: [{ name: 'Olive', hex: '#5d6342' }, { name: 'Black', hex: '#1b1d21' }],     price: 2799, sizes: ['M','L','XL'],            fabric: 'Nylon shell',       desc: 'Lightweight bomber with ribbed cuffs and a zip front.' },
  { id: 12, name: 'Gym T-Shirt',       cat: 'active', style: 'Gym T-Shirts', colours: [{ name: 'Black', hex: '#1b1d21' }, { name: 'Royal Blue', hex: '#2a4fb0' }, { name: 'Red', hex: '#b3262e' }],     price: 799,  sizes: ['S','M','L','XL'],        fabric: 'Quick-dry polyester', desc: 'A moisture-wicking tee for training and everyday wear.' }
];
// PRODUCTS-END

// Product ki pehli photo (admin se daali hui), nahi to category ki photo
function productImg(p) { return (p.images && p.images[0]) || `images/${p.cat}.jpg`; }

// ===== Stock (admin panel se aata hai) =====
// stockOf: null = is product ka stock track nahi hota (jitna chaho), warna kitne bache hain (10 se zyada ho to 10 dikhta hai)
function stockOf(p, colour, size) {
  if (!p.variants) return null;
  const v = p.variants.find(x => x.colour === (colour || '') && x.size === size);
  return v ? v.qty : 0;
}
function isSoldOut(p) { return !!p.variants && p.variants.every(v => v.qty <= 0); }
function colourSoldOut(p, colour) { return !!p.variants && p.variants.filter(v => v.colour === (colour || '')).every(v => v.qty <= 0); }

// Cart/checkout mein dikhane ke liye: us colour ki pehli photo (agar daali ho)
function colourImg(p, name) {
  const c = (p.colours || []).find(x => x.name === name);
  return c && c.images && c.images[0] ? c.images[0] : '';
}

// ===== Size charts =====
// Neeche ke numbers aam (standard) body measurements hain. Apne kapdon ke hisaab se zaroor check karke badal lo,
// galat chart se returns badhte hain. Naya chart: rows mein har size ke liye [..columns] likho.
const SIZE_CHARTS = {
  bottom: {
    title: 'Bottomwear', sub: 'Jeans, trousers, chinos, cargos, joggers, shorts',
    cols: ['Standard size', 'Waist (in)', 'Inseam (in)'], measure: [1, 2], showStandard: true,
    rows: { S: ['30', '28 - 30', '29'], M: ['32', '30 - 32', '29'], L: ['34', '32 - 34', '29'], XL: ['36', '34 - 36', '29'], XXL: ['38', '36 - 38', '29'] },
    tips: ['Waist: measure around your natural waistline, over a thin layer of clothing.', 'Inseam: measure from the crotch down to the ankle.']
  },
  top: {
    title: 'Topwear', sub: 'Shirts, t-shirts, hoodies, jackets, activewear',
    cols: ['Chest (in)', 'Length (in)'], measure: [0, 1],
    rows: { S: ['36 - 38', '27'], M: ['38 - 40', '28'], L: ['40 - 42', '29'], XL: ['42 - 44', '30'], XXL: ['44 - 46', '31'] },
    tips: ['Chest: measure around the fullest part of your chest, keeping the tape level.', 'If you are between two sizes, choose the larger one. For an oversized fit, choose your usual size.']
  },
  kurta: {
    title: 'Ethnic wear', sub: 'Kurtas, kurta sets, Nehru jackets, sherwanis',
    cols: ['Chest (in)', 'Kurta length (in)'], measure: [0, 1],
    rows: { S: ['36 - 38', '40'], M: ['38 - 40', '41'], L: ['40 - 42', '42'], XL: ['42 - 44', '43'], XXL: ['44 - 46', '44'] },
    tips: ['Chest: measure around the fullest part of your chest.', 'Ethnic wear is cut a little relaxed. If you are between sizes, choose the smaller one for a neat fit.']
  },
  blazer: {
    title: 'Suits and blazers', sub: 'Blazers, suits, tuxedos',
    cols: ['Standard size', 'Chest (in)', 'Shoulder (in)'], measure: [1, 2], showStandard: false,
    rows: { S: ['38', '36 - 38', '17'], M: ['40', '38 - 40', '17.5'], L: ['42', '40 - 42', '18'], XL: ['44', '42 - 44', '18.5'], XXL: ['46', '44 - 46', '19'] },
    tips: ['Shoulder: measure across the back from one shoulder point to the other.', 'Blazers are fitted. If you are between sizes, choose the larger one.']
  }
};
function chartKey(p) {
  if (p.cat === 'bottomwear' || ['Track Pants', 'Sports Shorts'].includes(p.style)) return 'bottom';
  return { ethnic: 'kurta', suits: 'blazer' }[p.cat] || 'top';
}
// Bottomwear mein "S" se kuch samajh nahi aata, isliye "S (30)" dikhate hain
function sizeLabel(p, size) {
  const c = SIZE_CHARTS[chartKey(p)];
  return c.showStandard && c.rows[size] ? `${size} (${c.rows[size][0]})` : size;
}