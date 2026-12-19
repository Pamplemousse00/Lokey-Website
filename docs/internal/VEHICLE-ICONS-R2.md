# Vehicle icons and v17 setup

Run database/migrations/MIGRATION-V9.sql in the existing D1 database before deploying. Fresh installs use database/schema.sql. Check the Compatibility checks tab after submitting a search. The marketing CSV is for new opt-ins only. Keep unsubscribes suppressed in your CRM. The site does not run the email campaign.

For the light deployment, extract the icons ZIP and upload the WebPs directly to the root of a dedicated private R2 bucket. The site serves any lowercase, hyphenated WebP key in that bucket publicly. Bind it to the Pages project under Settings > Bindings > Add > R2 bucket with variable VEHICLE_ICONS. Redeploy. No public bucket URL is needed.

For a local deployment, put the same WebPs in assets/vehicle-icons/ before deploying. Local files take precedence per model. Delete this folder and redeploy to switch back to R2. When merging the light version into an old repository, explicitly remove the old folder. Keep assets/vehicle-generic.webp in either mode.

Use lowercase make-model.webp filenames without years. Remove periods and apostrophes and turn other spaces or punctuation into hyphens. Use transparent 200 × 200 WebPs under 128 KiB. Example /api/vehicle-icons/honda-civic should serve the car. A missing image triggers a legacy alias retry where available, then the generic car. Allow five minutes for cached icons to expire.
