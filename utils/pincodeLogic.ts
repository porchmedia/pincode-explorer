
import { PincodeState, PincodeRecord } from '../types';

// Cartesian product generator
export const generateCartesianProduct = (arrays: string[][]): string[] => {
  return arrays.reduce<string[]>((acc, curr) => {
    const res: string[] = [];
    acc.forEach((a) => {
      curr.forEach((b) => {
        res.push(a + b);
      });
    });
    return res;
  }, [""]);
};

export const getMatrixFromState = (state: PincodeState): string[][] => {
  return [0, 1, 2, 3, 4, 5].map((idx) => {
    const key = idx as keyof PincodeState;
    return state[key].length > 0 ? state[key] : ["*"];
  });
};

export const calculateStats = (patterns: string[]) => {
  let totalCombinations = 0;
  
  patterns.forEach(pat => {
    const wildcards = (pat.match(/\*/g) || []).length;
    totalCombinations += Math.pow(10, wildcards);
  });

  return totalCombinations;
};

// Helper to generate the Regex object based on current selection
export const createPincodeRegex = (state: PincodeState): RegExp => {
  const regexParts = [0, 1, 2, 3, 4, 5].map((idx) => {
    const key = idx as keyof PincodeState;
    const selected = state[key];
    if (selected.length === 0) return "\\d"; // Match any digit
    return `[${selected.join("")}]`; // Match selected digits
  });

  const regexString = `^${regexParts.join("")}$`;
  return new RegExp(regexString);
};

/**
 * Creates a strict regex for finding a specific pincode in text.
 * Handles spaces (e.g. "560 095") and ensures it's not part of a phone number
 * by using negative lookbehind/lookahead for digits.
 */
export const createStrictPincodeHighlighterRegex = (pincode: string): RegExp => {
  if (!pincode) return /(?!)/; // Match nothing

  // 1. Remove existing spaces to get raw digits
  const raw = pincode.replace(/\s+/g, '');
  
  // 2. Create pattern that allows optional spaces between digits
  // e.g. 5\s*6\s*0\s*0\s*9\s*5
  const spacedPattern = raw.split('').join('\\s*');

  // 3. Wrap in Lookbehind (?<!\d) and Lookahead (?!\d) 
  // This ensures we don't match if there is a digit immediately before or after
  return new RegExp(`(?<!\\d)(${spacedPattern})(?!\\d)`, 'g');
};

export const filterDataByState = (state: PincodeState, data: PincodeRecord[]): PincodeRecord[] => {
  const regex = createPincodeRegex(state);
  // Ensure data pincode is clean before checking
  return data.filter(record => regex.test(record.pincode.replace(/\s+/g, '')));
};

export const checkPincodeMatch = (pincode: string | null, state: PincodeState): boolean => {
  if (!pincode) return false;
  // Normalize pincode (remove spaces, etc) before checking regex
  const normalizedPincode = pincode.replace(/\s+/g, '');
  const regex = createPincodeRegex(state);
  return regex.test(normalizedPincode);
};

export const parsePincodeCsv = (csvText: string): PincodeRecord[] => {
  const lines = csvText.split('\n');
  const records: PincodeRecord[] = [];
  
  // Try to detect header
  let startIndex = 0;
  if (lines.length > 0 && lines[0].toLowerCase().includes('pincode')) {
    startIndex = 1;
  }
  
  for (let i = startIndex; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    
    // Split by comma, but respect quotes
    // Regex explains: Match comma only if not inside quotes
    const columns = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
    
    if (columns.length >= 4) {
       const pincode = columns[0].trim().replace(/["']/g, "");
       let placeName = columns[1].trim();
       // Remove quotes if present
       if (placeName.startsWith('"') && placeName.endsWith('"')) {
         placeName = placeName.slice(1, -1);
       }
       
       const state = columns[2].trim().replace(/["']/g, "");
       const district = columns[3].trim().replace(/["']/g, "");
       
       // Basic validation
       if (/^\d+$/.test(pincode)) {
           records.push({ 
               pincode, 
               placeName, 
               district,
               state 
           });
       }
    }
  }
  return records;
};
