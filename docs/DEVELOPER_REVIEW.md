# NutriAssist — Developer Review Pack

> **Review status: preview / not clinically validated for production.** This branch is prepared for engineering and clinical review. Do not use it as the sole basis for diagnosis, prescribing, or patient management until the checks below are completed and signed off.

## 1. Project snapshot

- Arabic, RTL, single-page clinical nutrition web app packaged with Capacitor for Android.
- Main source: `correct-source.html`.
- Android web entry: `www/index.html`.
- Current source and Android entry were checked and have the same Git blob SHA at the time this review pack was prepared.
- Capacitor app ID: `com.nutriassist.app`; app name: `NutriAssist`.
- Offline-first storage uses browser local storage and Android native plugins for device identity, backup, and print integration.
- Android build workflow: `.github/workflows/build-android.yml`.
- Arabic Cairo font assets are copied into `www/fonts` during the workflow.

## 2. Existing feature inventory (static source inspection)

- Patient profile and consultation workflow.
- Anthropometric measurements and calculation wizard.
- Energy equation selector with Mifflin–St Jeor, Harris–Benedict (original/revised), WHO/FAO, Schofield, Owen, kcal/kg estimates, Curreri, and Ireton–Jones options.
- BMI, IBW, ABW, energy/macronutrient outputs, and fluid estimate UI.
- Food database and custom food entry; source currently declares 270 default food records and 12 exchange groups.
- Food exchange database with 12 groups.
- Food–drug interaction lookup.
- Meal plan editing, saved consultations, patient records, laboratory reference display, ADIME/PES tools, simulation cases, backup/restore, and PDF/print paths.
- Offline device identity and signed activation-token verification are present in the source.
- A visual student/specialist interface preview control is present.

This list is an inventory of code paths and UI, **not a statement that every feature has passed functional testing**.

## 3. Known gaps that must be resolved before a production release

### Access control and licensing
- The student/specialist preview is a visual preview only. Hiding navigation elements with CSS is not authorization.
- The current activation flow explicitly shows a developer welcome for `accountType === 'developer'`; student and specialist entitlements need a complete, centralized role model.
- Specialist-only intake questionnaires and their file access must be enforced by application logic, not by hiding buttons.
- Test single-device, multi-device, expiry, not-yet-valid, clock rollback, invalid signature, and revoked/invalid token cases.
- Do not claim that offline licenses can be centrally revoked while the device remains offline.

### Clinical calculations
- Independently validate every equation implementation, coefficient, unit, age range, sex parameter, and population restriction against its primary reference.
- Confirm how the selected equation is converted into total energy needs; inspect activity/stress factors and avoid stacking factors that are not clinically justified.
- Validate the IBW and adjusted-weight methods and make the chosen method and assumptions visible in the report.
- Pediatric BMI requires age- and sex-specific growth reference interpretation (for example, BMI-for-age z-scores/percentiles); a raw adult BMI category must not be shown as a pediatric diagnosis.
- Fluid estimates, pregnancy/lactation, older adults, renal disease, liver disease, heart failure, burns, and ICU pathways require separate specialist validation and explicit contraindication/override warnings.
- Do not present generic kcal/kg or fluid rules as patient-specific prescriptions.
- Add automated reference cases with expected outputs and tolerance bands before enabling clinical use.

### Food composition and exchanges
- The source currently declares 218 default food records and 12 exchange groups.
- Food values need source-level provenance: reference name, edition/year, food code, preparation state, edible portion, serving weight, and nutrient units.
- Verify all local Yemeni and Jordanian entries against identifiable composition studies/databases. A food label alone is not a source.
- The fats exchange is currently represented as 45 kcal and 5 g fat, with 0 g carbohydrate and protein explicitly recorded. Its individual serving examples and source provenance still require line-by-line validation.
- Distinguish raw, cooked, drained, fried, and recipe-based values. For mixed dishes, show recipe assumptions and serving mass.
- Never silently convert missing nutrient values to zero; zero and unknown are different.

### Yemen Hijri calendar
- The current date adjustment subtracts one day from the calculated Hijri date as a preliminary display correction.
- This is **not** an official Yemen moon-sighting calendar and can be wrong around month boundaries. Replace it with a maintained local override/calendar source before relying on religious dates or automatic occasion detection.

### Reports and Android behavior
- Validate Arabic font loading inside the actual Android print WebView, not only in the main app.
- Test multi-page A4 reports, repeated table headers, page breaks, long Arabic names, signatures, and saving as PDF on real Android devices.
- Confirm native file plugin success/failure feedback and permissions.
- Verify backup restoration does not overwrite unrelated patient data and handles malformed/older backup versions safely.

## 4. Required engineering test pass

| Area | Minimum checks | Evidence required |
|---|---|---|
| Startup | Clean install, offline launch, resume after force-stop | Device + Android version |
| Persistence | Patient, profile, foods, plans, theme survive restart | Before/after test notes |
| Licensing | Valid/invalid/expired/multi-device/clock rollback | Token fixture + expected result |
| Roles | Student vs specialist vs developer, including direct navigation attempts | Access-control test results |
| Calculations | Equation fixtures by age/sex/weight/height and boundary values | Reference and expected outputs |
| Clinical pathways | Kidney, liver, heart failure, ICU, burns, pregnancy, pediatrics | Signed clinician review |
| Food database | Nutrients, portion weights, food states, citations | Source audit |
| Reports | Arabic text, doctor identity, signature, pagination, PDF save | Sample PDFs from devices |
| Backup | Export, import, malformed file, older schema | Restore test report |

## 5. Build and review

1. Review this branch: `feature/nutriassist-clinical-v2`.
2. Compare it with `main` before merging.
3. Run the GitHub Actions workflow **Build NutriAssist Android APK** manually against this branch.
4. Install the resulting APK on at least one physical Android device and test offline.
5. Do not publish a production APK until the clinical and security checks above are signed off.

The workflow currently has manual dispatch and push triggers for `main` and `feature/nutriassist-clinical-v2`; repeated pushes can cancel older in-progress builds because the workflow uses a shared concurrency group.

## 6. Scope of this review pack

This document was prepared from static inspection of repository source and workflow configuration. No Android APK build, emulator/device run, clinical validation, penetration test, or PDF output test is claimed here. Reviewers should record findings as GitHub issues or PR comments and attach reproducible steps.
