# Demo data and artwork

All people, clinician licenses, plan relationships, utilization and schedules in this application are fictional. The portraits are generated illustrations of fictitious people. Patient names and coordinates are absent from the match request.

- [Profiles](../data/clinicians.json) and [schedules](../src/server/simulator.ts) supply the fixtures. Directory IDs correspond to the two local portrait sheets.
- The chair, bottle, clock and calendar were rendered in Blender as 12-frame WebP strips. The line drawings and motion are local to the UI.
- The [Geist variable font](../public/type.woff2) is the Latin subset distributed by Fontsource. Its [SIL Open Font License](../public/Geist-LICENSE.txt) accompanies the font.
- Plan wordmarks identify [Aetna](https://www.aetna.com/), [Cigna Healthcare](https://www.cigna.com/) and [UnitedHealthcare](https://www.uhc.com/). They illustrate the plan selector. No endorsement or network relationship is implied.
- [State boundaries](../public/states.json) are a simplified extract from the U.S. Census Bureau’s [2024 state cartographic boundary file](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_500k.zip) at 1:500,000 scale. The client checks coordinates locally. It omits a suggestion when the estimated accuracy plus a 150 m margin overlaps a boundary. The patient can always select their residence manually.
