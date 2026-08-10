// ============================================================
// pdfGenerator.js — Generates structured PDF documentation
// Using jsPDF with custom dark/accent theme & full code listing
// ============================================================

import { jsPDF } from "jspdf";

/**
 * Generates and downloads a structured PDF documentation report.
 * 
 * @param {Object} options
 * @param {string} options.code           - Full source code present in editor
 * @param {string} options.language       - Programming language (e.g. javascript, python)
 * @param {string} options.summary        - High level code summary
 * @param {string} options.timeComplexity - Time complexity string
 * @param {string} options.spaceComplexity- Space complexity string
 * @param {Array<string>} options.improvements - Array of improvement suggestions
 */
export function generateCodeDocPDF({
  code = "",
  language = "javascript",
  summary = "",
  timeComplexity = "N/A",
  spaceComplexity = "N/A",
  improvements = [],
}) {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth  = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin     = 15;
  const contentW   = pageWidth - margin * 2;

  let y = margin;

  // Helper for adding headers on new pages
  const checkNewPage = (neededHeight = 15) => {
    if (y + neededHeight > pageHeight - 15) {
      doc.addPage();
      y = margin;
      addPageHeader();
    }
  };

  const addPageHeader = () => {
    doc.setFillColor(30, 41, 59); // dark slate
    doc.rect(0, 0, pageWidth, 12, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(203, 213, 225);
    doc.text("CODECANVAS AI | CODE DOCUMENTATION REPORT", margin, 8);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(148, 163, 184);
    doc.text(language.toUpperCase(), pageWidth - margin, 8, { align: "right" });
  };

  // ── 1. Main Cover Banner ────────────────────────────────────
  doc.setFillColor(15, 23, 42); // dark background
  doc.rect(0, 0, pageWidth, 42, "F");

  // Title
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(168, 85, 247); // purple accent
  doc.text("CODE DOCUMENTATION REPORT", margin, 18);

  // Subtitle / Meta
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(226, 232, 240);
  doc.text(`Language: ${language.toUpperCase()}    |    Generated: ${new Date().toLocaleString()}    |    Total Lines: ${code.split("\n").length}`, margin, 27);

  // Decorative accent line
  doc.setDrawColor(168, 85, 247);
  doc.setLineWidth(1);
  doc.line(margin, 34, pageWidth - margin, 34);

  y = 48;

  // ── 2. Executive Summary Section ───────────────────────────
  checkNewPage(25);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Executive Code Summary", margin, y);
  y += 6;

  // Summary box
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);

  const splitSummary = doc.splitTextToSize(summary || "No summary provided.", contentW - 6);
  const summaryBoxH  = splitSummary.length * 5 + 6;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, summaryBoxH, 2, 2, "FD");

  doc.text(splitSummary, margin + 3, y + 5);
  y += summaryBoxH + 10;

  // ── 3. Complexity Analysis Section ──────────────────────────
  checkNewPage(35);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("2. Algorithmic Complexity Analysis", margin, y);
  y += 6;

  const cardW = (contentW - 6) / 2;

  // Time Complexity Card
  doc.setFillColor(245, 243, 255); // light purple
  doc.setDrawColor(216, 180, 254);
  doc.roundedRect(margin, y, cardW, 22, 2, 2, "FD");

  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(126, 34, 206);
  doc.text("TIME COMPLEXITY (TC)", margin + 4, y + 6);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  const tcLines = doc.splitTextToSize(timeComplexity, cardW - 8);
  doc.text(tcLines, margin + 4, y + 13);

  // Space Complexity Card
  doc.setFillColor(236, 253, 245); // light emerald
  doc.setDrawColor(167, 243, 208);
  doc.roundedRect(margin + cardW + 6, y, cardW, 22, 2, 2, "FD");

  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(4, 120, 87);
  doc.text("SPACE COMPLEXITY (SC)", margin + cardW + 10, y + 6);

  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  const scLines = doc.splitTextToSize(spaceComplexity, cardW - 8);
  doc.text(scLines, margin + cardW + 10, y + 13);

  y += 28;

  // ── 4. Key Improvements & Recommendations ─────────────────
  if (improvements && improvements.length > 0) {
    checkNewPage(30);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("3. Key Improvements & Recommendations", margin, y);
    y += 6;

    improvements.forEach((item, idx) => {
      checkNewPage(12);
      doc.setFillColor(168, 85, 247);
      doc.circle(margin + 2, y + 2, 1.2, "F");

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      const itemText = doc.splitTextToSize(`${item}`, contentW - 8);
      doc.text(itemText, margin + 6, y + 3);
      y += itemText.length * 4.5 + 3;
    });

    y += 4;
  }

  // ── 5. Full Code Listing Section ────────────────────────────
  checkNewPage(30);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text("4. Full Source Code Listing", margin, y);
  y += 7;

  // Render monospaced code blocks line by line
  const lines = code.split("\n");
  doc.setFont("courier", "normal");
  doc.setFontSize(8);

  lines.forEach((lineText, index) => {
    checkNewPage(5);

    // Dark line background for code
    doc.setFillColor(241, 245, 249);
    doc.rect(margin, y, contentW, 4.5, "F");

    // Line number margin
    doc.setTextColor(148, 163, 184);
    const lineNoStr = String(index + 1).padStart(3, " ");
    doc.text(lineNoStr, margin + 2, y + 3.2);

    // Vertical line separator
    doc.setDrawColor(203, 213, 225);
    doc.line(margin + 12, y, margin + 12, y + 4.5);

    // Code line text
    doc.setTextColor(30, 41, 59);
    const safeLine = lineText.replace(/\t/g, "  ").slice(0, 95); // truncate if ultra long
    doc.text(safeLine, margin + 14, y + 3.2);

    y += 4.5;
  });

  // Footer on all pages
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: "right" });
    doc.text("CodeCanvas AI Platform — Confidential Code Report", margin, pageHeight - 8);
  }

  // Trigger download on computer
  const sanitizedLang = language.replace(/[^a-zA-Z0-9]/g, "_");
  const fileName = `Code_Documentation_${sanitizedLang}_${Date.now()}.pdf`;
  doc.save(fileName);
}
