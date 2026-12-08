# Release signing audit — 2026-12-09

## Gradle signing contract

The Android release build expects exactly these four environment variables:

1. `TABLETASTE_RELEASE_STORE_FILE`
2. `TABLETASTE_RELEASE_STORE_PASSWORD`
3. `TABLETASTE_RELEASE_KEY_ALIAS`
4. `TABLETASTE_RELEASE_KEY_PASSWORD`

All four are required for an `assembleRelease` task. Debug builds deliberately remain possible without them.

## Located signing artifacts

| Artifact | Location | Finding |
| --- | --- | --- |
| Candidate release keystore | `android/app/tabletaste-release.jks` | Present; its contents cannot be inspected without the existing keystore password. |
| Android debug keystore | `%USERPROFILE%/.android/debug.keystore` | Present; not valid for client release signing. |
| PKCS#12 / PFX backup | Inspected project Android and standard Android profile locations | No additional backup confirmed. |
| Signing property/credential config | Project Gradle files, Android profile, standard credential targets | No usable stored release configuration located. |

No password, private key, or keystore contents were read or exposed during this audit.

## Previous release identity

The preserved v0.2.0 APK was inspected with Android signing tools:

| Field | Value |
| --- | --- |
| Package | `com.tabletaste.standindemo` |
| Label | `TableTaste Stand-in` |
| Version | `0.2.0` / code `2` |
| Certificate subject | `CN=TableTaste Stand-in, OU=Client Demo, O=TableTaste, L=Dubai, C=AE` |
| Certificate SHA-256 | `91:EF:27:2D:F0:09:A5:4A:06:87:0D:95:BB:31:19:21:E8:8D:40:24:D5:6E:FA:C5:55:D0:76:D1:E8:3B:FA:77` |

This is an internal **stand-in/client-demo identity**. Reusing its key is appropriate only when publishing an update to this exact demo package. It is not evidence that it is the client’s final branded production identity.

## Safe recovery procedure

Run the following in a private PowerShell window. It securely prompts for passwords, stores them in the Windows **User** environment required by Gradle, and never prints them. Do not paste the values into chat.

```powershell
$storeFile = 'C:\Users\avadu\OneDrive\Desktop\CLIENT 1\android\app\tabletaste-release.jks'

# If you do not know the alias, this securely prompts for the keystore password
# and lists aliases/certificate fingerprints without revealing the password.
keytool -list -v -keystore $storeFile

function Set-TableTasteUserSecret {
  param([Parameter(Mandatory)][string]$Name, [Parameter(Mandatory)][string]$Prompt)
  $secure = Read-Host -Prompt $Prompt -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    [Environment]::SetEnvironmentVariable($Name, [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr), 'User')
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

[Environment]::SetEnvironmentVariable('TABLETASTE_RELEASE_STORE_FILE', $storeFile, 'User')
[Environment]::SetEnvironmentVariable('TABLETASTE_RELEASE_KEY_ALIAS', (Read-Host 'Existing key alias'), 'User')
Set-TableTasteUserSecret 'TABLETASTE_RELEASE_STORE_PASSWORD' 'Existing keystore password'
Set-TableTasteUserSecret 'TABLETASTE_RELEASE_KEY_PASSWORD' 'Existing key password'
```

After the values are set, restart the build process or resume this chat. The release process must first compare the keystore certificate SHA-256 against the previous APK fingerprint above. It must not sign with the key unless they match, and it must not generate a new key without explicit approval.
