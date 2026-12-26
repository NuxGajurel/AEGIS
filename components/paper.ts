export const STAMP = "#1f3fae", INK = "#15171c", ALARM = "#c8102e";

/** A made-up certificate, 880 by 620. Marked as a sample so it can't pass for a real one. */
export function paper(c: CanvasRenderingContext2D, w: number, h: number, font: string) {
  c.fillStyle = "#fbfbf8"; c.fillRect(0, 0, w, h);
  c.strokeStyle = STAMP; c.lineWidth = 5; c.strokeRect(22, 22, w - 44, h - 44);
  c.lineWidth = 1.5; c.strokeRect(32, 32, w - 64, h - 64);
  c.fillStyle = INK; c.textAlign = "center";
  c.font = `700 46px ${font}`; c.fillText("नमूना प्रमाणपत्र", w / 2, 96);
  c.font = `600 25px ${font}`; c.fillText("SAMPLE CERTIFICATE", w / 2, 132);
  c.fillStyle = "#d9dce6"; c.fillRect(64, 178, 180, 220);
  c.fillStyle = "#7b8199"; c.beginPath(); c.arc(154, 260, 43, 0, 7); c.fill();
  c.beginPath(); c.ellipse(154, 398, 76, 86, 0, Math.PI, 0); c.fill();
  c.textAlign = "left"; c.fillStyle = INK; c.font = `600 29px ${font}`;
  ["नाम: नमूना व्यक्ति", "Name: Sample Person", "ठेगाना: नमूना नगर", "No. 00-00-00-00000", "Date: 2083-00-00"].forEach((t, i) => c.fillText(t, 282, 212 + i * 46));
  c.fillStyle = "#4c5060"; c.font = `500 21px ${font}`;
  ["This sample was drawn for a demonstration only.", "It has no legal value and names no real person.", "यो नमूना मात्र हो।"].forEach((t, i) => c.fillText(t, 64, 462 + i * 34));
  c.strokeStyle = c.fillStyle = ALARM; c.lineWidth = 5; c.beginPath(); c.arc(w - 130, h - 125, 64, 0, 7); c.stroke();
  c.textAlign = "center"; c.font = `700 28px ${font}`; c.fillText("नमूना", w - 130, h - 117);
}
