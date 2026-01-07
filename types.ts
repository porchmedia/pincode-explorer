
export interface PincodeRecord {
  pincode: string;
  placeName: string;
  district: string;
  state: string;
}

export type DigitSelection = string[]; // Array of selected digits '0'-'9'

export interface PincodeState {
  0: DigitSelection; // Zone
  1: DigitSelection; // Subzone
  2: DigitSelection; // District
  3: DigitSelection; // Route 1
  4: DigitSelection; // Route 2
  5: DigitSelection; // Office
}

export interface PincodeMatch {
  pincode: string;
  page: number;
  // [x, y, width, height] in PDF coordinate space (usually 72 DPI)
  rect: [number, number, number, number]; 
  contextText?: string; 
}

export interface AnalyzedDocument {
  id: string;
  fileName: string;
  fileSize: string;
  fileData?: ArrayBuffer; // Raw data for rendering
  status: 'scanning' | 'ready' | 'error';
  
  // Aggregated extracted data
  extractedPincodes: string[]; 
  
  // Traceability Data
  matches: PincodeMatch[];
  pageCount: number;
  
  isMatch: boolean;
  uploadTimestamp: number;
}

export const DIGIT_LABELS = [
  "Zone",
  "Subzone",
  "District",
  "Route / Sector",
  "Delivery Office",
  "Sub Office"
];

export const ALL_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
