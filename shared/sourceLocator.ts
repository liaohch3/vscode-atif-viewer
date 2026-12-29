/**
 * Zero-dependency JSON scanner that locates exact 1-based line numbers for
 * every step inside ATIF v1.x JSON documents (single object, array, and
 * recursively nested `subagent_trajectories`).
 */
export function locateV1StepLines(jsonText: string): Map<string, number[]> {
  const result = new Map<string, number[]>();
  const len = jsonText.length;
  let pos = 0;
  let line = 1;

  const skipWhitespace = () => {
    while (pos < len) {
      const ch = jsonText.charCodeAt(pos);
      if (ch === 32 || ch === 9 || ch === 13) {
        pos += 1;
      } else if (ch === 10) {
        pos += 1;
        line += 1;
      } else {
        break;
      }
    }
  };

  const readString = (): string => {
    // Assumes jsonText[pos] === '"'
    pos += 1;
    let out = '';
    while (pos < len) {
      const ch = jsonText.charCodeAt(pos);
      if (ch === 34) {
        pos += 1;
        return out;
      }
      if (ch === 92) {
        // Escape sequence
        pos += 1;
        if (pos >= len) {
          throw new Error('Unexpected EOF in string escape');
        }
        const esc = jsonText[pos];
        pos += 1;
        if (esc === 'n') out += '\n';
        else if (esc === 'r') out += '\r';
        else if (esc === 't') out += '\t';
        else if (esc === 'b') out += '\b';
        else if (esc === 'f') out += '\f';
        else if (esc === 'u') {
          const hex = jsonText.slice(pos, pos + 4);
          if (hex.length === 4 && /^[0-9a-fA-F]{4}$/.test(hex)) {
            out += String.fromCharCode(parseInt(hex, 16));
            pos += 4;
          }
        } else {
          out += esc;
        }
      } else {
        if (ch === 10) {
          line += 1;
        }
        out += jsonText[pos];
        pos += 1;
      }
    }
    throw new Error('Unterminated string');
  };

  const skipPrimitive = () => {
    while (pos < len) {
      const ch = jsonText.charCodeAt(pos);
      if (
        ch === 32 ||
        ch === 9 ||
        ch === 10 ||
        ch === 13 ||
        ch === 44 || // ,
        ch === 93 || // ]
        ch === 125 // }
      ) {
        return;
      }
      pos += 1;
    }
  };

  const skipValue = () => {
    skipWhitespace();
    if (pos >= len) {
      throw new Error('Unexpected EOF');
    }
    const ch = jsonText.charCodeAt(pos);
    if (ch === 34) {
      readString();
    } else if (ch === 123) {
      skipObject();
    } else if (ch === 91) {
      skipArray();
    } else {
      skipPrimitive();
    }
  };

  const skipObject = () => {
    pos += 1; // '{'
    skipWhitespace();
    if (jsonText.charCodeAt(pos) === 125) {
      pos += 1;
      return;
    }
    while (pos < len) {
      skipWhitespace();
      if (jsonText.charCodeAt(pos) !== 34) {
        throw new Error('Expected string key');
      }
      readString();
      skipWhitespace();
      if (jsonText.charCodeAt(pos) !== 58) {
        throw new Error('Expected colon');
      }
      pos += 1;
      skipValue();
      skipWhitespace();
      const next = jsonText.charCodeAt(pos);
      if (next === 44) {
        pos += 1;
      } else if (next === 125) {
        pos += 1;
        return;
      } else {
        throw new Error('Expected comma or closing brace');
      }
    }
  };

  const skipArray = () => {
    pos += 1; // '['
    skipWhitespace();
    if (jsonText.charCodeAt(pos) === 93) {
      pos += 1;
      return;
    }
    while (pos < len) {
      skipValue();
      skipWhitespace();
      const next = jsonText.charCodeAt(pos);
      if (next === 44) {
        pos += 1;
      } else if (next === 93) {
        pos += 1;
        return;
      } else {
        throw new Error('Expected comma or closing bracket');
      }
    }
  };

  const scanStepsArray = (trajPath: string) => {
    skipWhitespace();
    if (jsonText.charCodeAt(pos) !== 91) {
      skipValue();
      return;
    }
    pos += 1; // '['
    const lines: number[] = [];
    skipWhitespace();
    if (jsonText.charCodeAt(pos) === 93) {
      pos += 1;
      result.set(trajPath, lines);
      return;
    }
    while (pos < len) {
      skipWhitespace();
      lines.push(line);
      skipValue();
      skipWhitespace();
      const next = jsonText.charCodeAt(pos);
      if (next === 44) {
        pos += 1;
      } else if (next === 93) {
        pos += 1;
        result.set(trajPath, lines);
        return;
      } else {
        throw new Error('Expected comma or closing bracket in steps');
      }
    }
  };

  const scanSubagentArray = (parentPath: string) => {
    skipWhitespace();
    if (jsonText.charCodeAt(pos) !== 91) {
      skipValue();
      return;
    }
    pos += 1; // '['
    let subIndex = 0;
    skipWhitespace();
    if (jsonText.charCodeAt(pos) === 93) {
      pos += 1;
      return;
    }
    while (pos < len) {
      skipWhitespace();
      scanTrajectoryObject(`${parentPath}.sub.${subIndex}`);
      subIndex += 1;
      skipWhitespace();
      const next = jsonText.charCodeAt(pos);
      if (next === 44) {
        pos += 1;
      } else if (next === 93) {
        pos += 1;
        return;
      } else {
        throw new Error('Expected comma or closing bracket in subagent_trajectories');
      }
    }
  };

  const scanTrajectoryObject = (trajPath: string) => {
    skipWhitespace();
    if (jsonText.charCodeAt(pos) !== 123) {
      skipValue();
      return;
    }
    pos += 1; // '{'
    skipWhitespace();
    if (jsonText.charCodeAt(pos) === 125) {
      pos += 1;
      return;
    }
    while (pos < len) {
      skipWhitespace();
      if (jsonText.charCodeAt(pos) !== 34) {
        throw new Error('Expected object key');
      }
      const key = readString();
      skipWhitespace();
      if (jsonText.charCodeAt(pos) !== 58) {
        throw new Error('Expected colon');
      }
      pos += 1;
      if (key === 'steps') {
        scanStepsArray(trajPath);
      } else if (key === 'subagent_trajectories') {
        scanSubagentArray(trajPath);
      } else {
        skipValue();
      }
      skipWhitespace();
      const next = jsonText.charCodeAt(pos);
      if (next === 44) {
        pos += 1;
      } else if (next === 125) {
        pos += 1;
        return;
      } else {
        throw new Error('Expected comma or closing brace');
      }
    }
  };

  try {
    skipWhitespace();
    if (pos >= len) {
      return result;
    }
    const first = jsonText.charCodeAt(pos);
    if (first === 123) {
      scanTrajectoryObject('');
    } else if (first === 91) {
      pos += 1; // '['
      let rootIdx = 0;
      skipWhitespace();
      if (jsonText.charCodeAt(pos) === 93) {
        return result;
      }
      while (pos < len) {
        skipWhitespace();
        scanTrajectoryObject(String(rootIdx));
        rootIdx += 1;
        skipWhitespace();
        const next = jsonText.charCodeAt(pos);
        if (next === 44) {
          pos += 1;
        } else if (next === 93) {
          break;
        } else {
          break;
        }
      }
    }
  } catch {
    return new Map<string, number[]>();
  }

  return result;
}
