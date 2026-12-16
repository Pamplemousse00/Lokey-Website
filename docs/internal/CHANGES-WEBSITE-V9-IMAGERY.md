# Website V9: imagery and deferred tester submission

- Replaces the generic coin-cell image in setup and product gallery with the selected branded concept rendering. The third product-gallery image now shows the selected dark navy packaging concept; the key-fob/car imagery elsewhere remains unchanged.
- Images are optimized WebP files. The portrait packaging image is contained without cropping. Existing logo, favicon and social preview are unchanged.
- Packaging artwork is a concept, not production packaging. The generated artwork includes a registered trademark symbol; remove it before public/commercial use unless registration has been confirmed. Verify safety labeling, dimensions, materials, and claims before printing.
- Continue in the tester details step only validates and stores the data in page memory. The catalogue fetch remains read-only. Turnstile and the contact/compatibility evidence write occur on final feedback submission (including the unfinished-setup route). Refreshing or closing the page can discard unfinished data.
- The legacy Alpha tester setup endpoint acknowledges old cached clients without storing an early record. Historical records are not deleted. No migration or new bindings required.
- Test: use the setup flow; verify the Network panel has no POST to /api/contact before Send feedback, then one final POST; confirm the tester feedback and vehicle outcome in admin. Existing R2 binding and email setup remain unchanged.
