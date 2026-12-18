import { strToU8, zipSync } from "fflate";
// Build a blank OOXML file locally. This function has no access to student state.
export function emptyRoster() {
  const types =
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
  const rels =
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="doc" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
  const headers = [
    "Full name",
    "Register no.",
    "College email",
    "Mobile",
    "Role",
  ];
  const widths = [2050, 1600, 2650, 1650, 1410];
  const borders = ["top", "bottom", "left", "right", "insideH", "insideV"]
    .map((side) => "<w:" + side + ' w:val="single" w:sz="5" w:color="8A9BA9"/>')
    .join("");
  const rows = Array.from(
    { length: 18 },
    (_, index) =>
      '<w:tr><w:trPr><w:trHeight w:val="480"/></w:trPr>' +
      headers
        .map(
          (label, i) =>
            '<w:tc><w:tcPr><w:tcW w:type="dxa" w:w="' +
            widths[i] +
            '"/>' +
            (index ? "" : '<w:shd w:fill="D6F2EE"/>') +
            "</w:tcPr><w:p><w:r><w:t>" +
            (index ? "" : label) +
            "</w:t></w:r></w:p></w:tc>",
        )
        .join("") +
      "</w:tr>",
  ).join("");
  const body =
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>SkillTrail | KIT student registration</w:t></w:r></w:p><w:p><w:r><w:t>Enter one student per row. Keep leading zeros. Save the completed file privately.</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblBorders>' +
    borders +
    "</w:tblBorders></w:tblPr><w:tblGrid>" +
    widths.map((n) => '<w:gridCol w:w="' + n + '"/>').join("") +
    "</w:tblGrid>" +
    rows +
    "</w:tbl></w:body></w:document>";
  return zipSync({
    "[Content_Types].xml": strToU8(types),
    "_rels/.rels": strToU8(rels),
    "word/document.xml": strToU8(body),
  });
}
