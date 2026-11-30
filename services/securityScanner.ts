/**
 * Safety & Security Utility: Exposed API Key Scanner
 * Scans generated code for exposed API keys, secret tokens, and credentials.
 * Automatically sanitizes code by converting hardcoded keys to environment variables.
 */

export interface SecurityFinding {
  type: string;
  keyMasked: string;
  line: number;
  rawMatch: string;
}

export interface SecurityScanResult {
  hasExposedKeys: boolean;
  findings: SecurityFinding[];
  securedCode: string;
  envVarAdditions: Array<{ key: string; value: string }>;
}

const API_KEY_PATTERNS = [
  {
    name: 'Google / Firebase API Key',
    regex: /AIzaSy[A-Za-z0-9_-]{33}/g,
    envVarName: 'VITE_FIREBASE_API_KEY',
  },
  {
    name: 'OpenAI API Key',
    regex: /sk-[a-zA-Z0-9]{32,}/g,
    envVarName: 'VITE_OPENAI_API_KEY',
  },
  {
    name: 'OpenAI Project Key',
    regex: /sk-proj-[a-zA-Z0-9_-]{20,}/g,
    envVarName: 'VITE_OPENAI_API_KEY',
  },
  {
    name: 'AWS Access Key ID',
    regex: /AKIA[0-9A-Z]{16}/g,
    envVarName: 'AWS_ACCESS_KEY_ID',
  },
  {
    name: 'GitHub Personal Access Token',
    regex: /(?:ghp_[a-zA-Z0-9]{36}|github_pat_[a-zA-Z0-9_]{22,})/g,
    envVarName: 'VITE_GITHUB_TOKEN',
  },
  {
    name: 'Generic Hardcoded Secret Assignment',
    regex: /(?:apiKey|api_key|secretKey|secret_key|accessToken|auth_token)\s*[:=]\s*["'](?!process\.env|import\.meta\.env|YOUR_|[A-Z_]+_KEY)([a-zA-Z0-9_.-]{20,})["']/g,
    envVarName: 'VITE_API_KEY',
  }
];

export const scanCodeForExposedKeys = (code: string): SecurityScanResult => {
  if (!code || typeof code !== 'string') {
    return {
      hasExposedKeys: false,
      findings: [],
      securedCode: code || '',
      envVarAdditions: [],
    };
  }

  const findings: SecurityFinding[] = [];
  const lines = code.split('\n');
  const envVarAdditions: Array<{ key: string; value: string }> = [];
  let securedCode = code;

  API_KEY_PATTERNS.forEach(({ name, regex, envVarName }) => {
    // Reset regex index
    regex.lastIndex = 0;
    
    lines.forEach((lineText, index) => {
      let match;
      const localRegex = new RegExp(regex.source, regex.flags);
      while ((match = localRegex.exec(lineText)) !== null) {
        const rawMatch = match[0];
        // Skip placeholders
        if (
          rawMatch.includes('YOUR_') ||
          rawMatch.includes('process.env') ||
          rawMatch.includes('import.meta.env') ||
          rawMatch.includes('XXXX') ||
          rawMatch.includes('EXAMPLE')
        ) {
          continue;
        }

        const masked = rawMatch.length > 8 
          ? `${rawMatch.substring(0, 4)}...${rawMatch.substring(rawMatch.length - 4)}`
          : '****';

        findings.push({
          type: name,
          keyMasked: masked,
          line: index + 1,
          rawMatch,
        });

        envVarAdditions.push({
          key: envVarName,
          value: rawMatch,
        });

        // Replace raw match in securedCode with import.meta.env reference
        if (rawMatch.startsWith('apiKey:') || rawMatch.includes('=')) {
          securedCode = securedCode.replace(rawMatch, `import.meta.env.${envVarName}`);
        } else {
          securedCode = securedCode.replace(new RegExp(escapeRegExp(rawMatch), 'g'), `import.meta.env.${envVarName}`);
        }
      }
    });
  });

  // Remove duplicate env additions
  const uniqueEnvVars = envVarAdditions.filter(
    (item, index, self) => index === self.findIndex((t) => t.key === item.key)
  );

  return {
    hasExposedKeys: findings.length > 0,
    findings,
    securedCode,
    envVarAdditions: uniqueEnvVars,
  };
};

const escapeRegExp = (string: string) => {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};
