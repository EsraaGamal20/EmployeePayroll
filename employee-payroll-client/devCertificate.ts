import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/**
 * The ASP.NET Core development certificate, which the API uses too, so only one has to be trusted.
 * It is read again at every start, so a renewed certificate needs no other step.
 */
export function readDevCertificate(): { cert: Buffer; key: Buffer } {
  // The exported private key is not encrypted, so it must not stay on the disk.
  const folder = mkdtempSync(join(tmpdir(), 'employee-payroll-'))
  try {
    const certFile = join(folder, 'localhost.pem')
    // Without this check, the export would create a certificate that browsers do not trust.
    runDevCerts('--check')
    runDevCerts('--export-path', certFile, '--format', 'Pem', '--no-password')
    return { cert: readFileSync(certFile), key: readFileSync(join(folder, 'localhost.key')) }
  } catch (error) {
    throw new Error('No HTTPS development certificate. Run "dotnet dev-certs https --trust" and start again.', {
      cause: error,
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

function runDevCerts(...options: string[]) {
  execFileSync('dotnet', ['dev-certs', 'https', ...options], { stdio: 'pipe' })
}
