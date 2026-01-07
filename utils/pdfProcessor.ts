import * as pdfjsLib from 'pdfjs-dist';
import * as XLSX from 'xlsx';
import { PincodeMatch, AnalyzedDocument } from '../types';

// Set worker source for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@4.0.379/build/pdf.worker.min.mjs`;

/**
 * Robust Regex for Indian Pincodes:
 * 1. (?<!\d)    : Negative Lookbehind - Ensure no digit immediately precedes.
 * 2. [1-9]      : Indian Pincodes start with 1-9. NEVER 0.
 * 3. \d{2}      : Next 2 digits.
 * 4. \s?        : Optional single space. Handles "175 028".
 * 5. \d{3}      : Last 3 digits.
 * 6. (?!\d)     : Negative Lookahead - Ensure no digit immediately follows.
 */
const PINCODE_REGEX = /(?<!\d)([1-9]\d{2}\s?\d{3})(?!\d)/g;

interface TextItem {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Validates if a found match is actually a pincode based on surrounding text.
 * Filters out Phone numbers, Fax, STD codes, etc.
 */
const isValidPincodeContext = (fullText: string, matchIndex: number): boolean => {
  // Get the 15 characters preceding the match
  const precedingText = fullText.substring(Math.max(0, matchIndex - 15), matchIndex);

  // 1. Check for Hyphenated Phone/Fax: "01907-" or "01907 - "
  if (/\d\s*[-–]\s*$/.test(precedingText)) {
    return false;
  }

  // 2. Check for Parentheses: "(250015"
  if (/\(\s*$/.test(precedingText)) {
    if (!/(Pin|Code|PIN|CODE)\s*\(\s*$/.test(precedingText)) {
      return false;
    }
  }

  // 3. Check for Forward Slash: "238282/"
  if (/\/\s*$/.test(precedingText)) {
    return false;
  }

  // 4. Check for STD Code Preceding: "08234 287282"
  if (/\b0\d+\s+$/.test(precedingText)) {
    return false;
  }

  return true;
};

/**
 * Generic Pincode Extractor from a String
 */
const extractPincodesFromString = (text: string, pageIndex: number = 1): { matches: PincodeMatch[], pincodes: Set<string> } => {
  const matches: PincodeMatch[] = [];
  const foundPincodes = new Set<string>();
  let match;
  
  // Reset regex lastIndex
  PINCODE_REGEX.lastIndex = 0;

  while ((match = PINCODE_REGEX.exec(text)) !== null) {
    const rawMatch = match[0];
    const cleanPincode = rawMatch.replace(/[\s-]/g, '');
    
    if (cleanPincode.length !== 6) continue;
    if (['0'].includes(cleanPincode[0])) continue; 

    if (!isValidPincodeContext(text, match.index)) {
      continue;
    }

    foundPincodes.add(cleanPincode);
    // For non-PDF files, we don't have coordinates, so we mock them or leave them generic
    matches.push({
      pincode: cleanPincode,
      page: pageIndex,
      rect: [0, 0, 0, 0], 
      contextText: text.substring(Math.max(0, match.index - 20), Math.min(text.length, match.index + 30)).trim()
    });
  }
  return { matches, pincodes: foundPincodes };
};

/**
 * Processes a file based on its type to find pincodes.
 */
export const processFile = async (file: File): Promise<Partial<AnalyzedDocument>> => {
  const arrayBuffer = await file.arrayBuffer();
  const fileType = file.type;
  const fileName = file.name.toLowerCase();
  
  const result: Partial<AnalyzedDocument> = {
    fileData: arrayBuffer,
    pageCount: 1,
    extractedPincodes: [],
    matches: [],
    isMatch: false
  };

  // 1. PDF Processing
  if (fileType === 'application/pdf' || fileName.endsWith('.pdf')) {
    const bufferForProcessing = arrayBuffer.slice(0);
    const loadingTask = pdfjsLib.getDocument(bufferForProcessing);
    const pdf = await loadingTask.promise;

    result.pageCount = pdf.numPages;
    const matches: PincodeMatch[] = [];
    const foundPincodes = new Set<string>();

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      
      const textItems: TextItem[] = textContent.items.map((item: any) => {
        const tx = item.transform;
        return { str: item.str, x: tx[4], y: tx[5], w: item.width, h: item.height || 12 };
      });

      textItems.sort((a, b) => {
        const yDiff = Math.abs(a.y - b.y);
        if (yDiff < 5) return a.x - b.x;
        return b.y - a.y; 
      });

      let fullText = "";
      const charMap: number[] = []; 

      textItems.forEach((item, idx) => {
        if (idx > 0) {
          const prev = textItems[idx - 1];
          if (Math.abs(prev.y - item.y) < 5 && (item.x - (prev.x + prev.w)) > 2) {
            fullText += " ";
            charMap.push(-1);
          }
        }
        for (let c of item.str) {
          fullText += c;
          charMap.push(idx);
        }
      });

      let match;
      PINCODE_REGEX.lastIndex = 0;
      
      while ((match = PINCODE_REGEX.exec(fullText)) !== null) {
        const rawMatch = match[0];
        const cleanPincode = rawMatch.replace(/[\s-]/g, '');
        
        if (cleanPincode.length !== 6 || cleanPincode[0] === '0') continue; 
        if (!isValidPincodeContext(fullText, match.index)) continue;

        const startIndex = match.index;
        const endIndex = startIndex + rawMatch.length;
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        const involvedItemIndices = new Set<number>();

        for (let i = startIndex; i < endIndex; i++) {
          const itemIdx = charMap[i];
          if (itemIdx !== -1 && itemIdx !== undefined) {
            involvedItemIndices.add(itemIdx);
          }
        }

        involvedItemIndices.forEach(idx => {
          const item = textItems[idx];
          if (item.x < minX) minX = item.x;
          if (item.x + item.w > maxX) maxX = item.x + item.w;
          if (item.y < minY) minY = item.y;
          if (item.y + item.h > maxY) maxY = item.y + item.h;
        });

        if (minX !== Infinity) {
          foundPincodes.add(cleanPincode);
          matches.push({
            pincode: cleanPincode,
            page: pageNum,
            rect: [minX - 2, minY - 2, (maxX - minX) + 4, (maxY - minY) + 4], 
            contextText: rawMatch
          });
        }
      }
    }
    result.matches = matches;
    result.extractedPincodes = Array.from(foundPincodes);
  } 
  // 2. Excel Processing (XLS, XLSX)
  else if (fileName.endsWith('.xls') || fileName.endsWith('.xlsx')) {
    try {
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });
      const matches: PincodeMatch[] = [];
      const foundPincodes = new Set<string>();
      
      let pageIndex = 1;
      workbook.SheetNames.forEach(sheetName => {
        const sheet = workbook.Sheets[sheetName];
        // Convert sheet to text (CSV format is usually easiest to regex parse)
        const csvText = XLSX.utils.sheet_to_csv(sheet);
        const extraction = extractPincodesFromString(csvText, pageIndex++);
        
        extraction.matches.forEach(m => matches.push(m));
        extraction.pincodes.forEach(p => foundPincodes.add(p));
      });
      
      result.pageCount = workbook.SheetNames.length;
      result.matches = matches;
      result.extractedPincodes = Array.from(foundPincodes);
    } catch (e) {
      console.error("Excel parse error", e);
      // Fallback to filename check if parsing fails
      const extraction = extractPincodesFromString(fileName);
      result.matches = extraction.matches;
      result.extractedPincodes = Array.from(extraction.pincodes);
    }
  }
  // 3. Text-Based Processing (TXT, CSV, JSON, HTML, GEOJSON)
  else if (
    fileType.includes('text') || 
    fileName.endsWith('.txt') || 
    fileName.endsWith('.csv') || 
    fileName.endsWith('.json') || 
    fileName.endsWith('.geojson') || 
    fileName.endsWith('.html') || 
    fileName.endsWith('.htm')
  ) {
    const textDecoder = new TextDecoder('utf-8');
    const textContent = textDecoder.decode(arrayBuffer);
    const extraction = extractPincodesFromString(textContent);
    result.matches = extraction.matches;
    result.extractedPincodes = Array.from(extraction.pincodes);
  }
  // 4. Binary/Media Files (Images, Video, Office, Archives, 3D)
  else {
    // Just check filename for pincodes
    const extraction = extractPincodesFromString(fileName);
    result.matches = extraction.matches;
    result.extractedPincodes = Array.from(extraction.pincodes);
  }

  result.isMatch = (result.extractedPincodes?.length || 0) > 0;
  return result;
};