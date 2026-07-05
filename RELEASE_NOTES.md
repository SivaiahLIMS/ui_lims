# Sivaya LIMS Frontend Release Notes

## Version 0.8.0
Release Date: July 5, 2026

### New Modules

#### AI Compare
- AI Compare page
- AI Compare summary cards
- Issue table
- Severity filters
- Run / Re-run AI Compare
- History support
- Ignore / Unignore support
- Parser Preview integration

#### Certificate of Analysis (COA)
- COA List
- COA Detail
- COA Preview
- COA Template Management
- Generate COA Dialog
- COA Lifecycle Actions
- PDF Download
- Approval Workflow

### Security

Added permissions:

- WORKSHEET_AI_COMPARE
- COA_VIEW
- COA_GENERATE
- COA_SUBMIT
- COA_APPROVE
- COA_RELEASE
- COA_PDF_GENERATE
- COA_PDF_DOWNLOAD

### Improvements

- Better loading indicators
- Branch-aware API calls
- Improved ActionGuard usage
- Responsive COA Preview

### Known Limitations

- PDF uses backend-generated document
- QR verification page not implemented
- COA template drag-and-drop editor planned

### Next Version

- Stability Management
- OOS
- OOT
- CAPA