// Draws a made-up certificate, clearly marked as a sample. Used by the seed and the tests.
import sharp from "sharp";

export async function sampleDocument(name = "Sample Person") {
  const line = (y: number, t: string, size = 40) => `<text x="520" y="${y}" font-size="${size}" font-family="sans-serif" fill="#0f1a33">${t}</text>`;
  const small = Array.from({ length: 7 }, (_, i) => `<text x="120" y="${800 + i * 44}" font-size="28" font-family="sans-serif" fill="#26304a">Sample text line ${i + 1}: this certificate was made for a demonstration and has no legal value at all.</text>`).join("");
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1130"><rect width="1600" height="1130" fill="#eef1e6"/>
    <rect x="40" y="40" width="1520" height="1050" fill="none" stroke="#2f3fb0" stroke-width="8"/>
    <text x="800" y="150" text-anchor="middle" font-size="64" font-weight="700" font-family="sans-serif" fill="#0f1a33">SAMPLE CERTIFICATE</text>
    <text x="800" y="210" text-anchor="middle" font-size="34" font-family="sans-serif" fill="#b03048">FICTIONAL, NOT A REAL DOCUMENT</text>
    <rect x="120" y="290" width="330" height="410" fill="#c8d1e6"/><circle cx="285" cy="440" r="80" fill="#6c7ba6"/><ellipse cx="285" cy="700" rx="135" ry="130" fill="#6c7ba6"/><rect x="120" y="700" width="330" height="135" fill="#eef1e6"/>
    ${line(340, `Name: ${name}`, 46)}${line(420, "Certificate number: 00-00-00-00000")}${line(500, "Date of birth: 2060-00-00")}${line(580, "Address: Sample Municipality, Ward 0")}${line(660, "Issued: 2080-00-00")}${small}</svg>`)).jpeg({ quality: 90 }).toBuffer();
}
