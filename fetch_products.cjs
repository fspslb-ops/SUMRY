
const https = require('https');

async function fetchPage(pageNo = 1) {
  const url = `https://sumrylebanon.com/index.php?p=products${pageNo > 1 ? `&&page_no=${pageNo}` : ''}`;
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function run() {
  const products = [];
  for (let i = 1; i <= 3; i++) {
    const data = await fetchPage(i);
    // This is a more robust extraction
    // Look for product containers. Based on common patterns, they might be in a div with a specific class.
    // Since I don't know the class, I'll look for the structure:
    // <h3>Name</h3> ... <img src="image"> ... <p>Description</p>
    
    // Let's try to find blocks that contain an h3
    const blocks = data.split(/<div[^>]*class=["'][^"']*col[^"']*["'][^>]*>/);
    blocks.shift(); // remove header
    
    for (const block of blocks) {
      const h3Match = block.match(/<h3[^>]*>(.*?)<\/h3>/);
      const imgMatch = block.match(/<img[^>]*src=["']([^"']+)["'][^>]*>/);
      // Descriptions might be in a p tag or a div
      const pMatch = block.match(/<p[^>]*>(.*?)<\/p>/);
      
      if (h3Match && imgMatch) {
        const name = h3Match[1].trim();
        if (name === "Search For:" || name === "Filter") continue;
        
        products.push({
          name,
          imageUrl: imgMatch[1].startsWith('http') ? imgMatch[1] : `https://sumrylebanon.com/${imgMatch[1]}`,
          description: pMatch ? pMatch[1].trim().replace(/<[^>]*>/g, '') : "High-quality Sumry energy solution."
        });
      }
    }
  }
  console.log(JSON.stringify(products, null, 2));
}

run().catch(console.error);
