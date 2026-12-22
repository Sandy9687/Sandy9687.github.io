SELECT county,
  count(*) AS parcels,
  count(*) FILTER (WHERE NOT was_valid) AS invalid_geometry,
  count(*) FILTER (WHERE pin IS NULL OR pin = '') AS missing_pin,
  count(*) FILTER (WHERE pin IN (SELECT pin FROM parcels p2 WHERE p2.county = p.county AND pin <> '' GROUP BY pin HAVING count(*) > 1)) AS duplicate_pin_features,
  count(*) FILTER (WHERE deeded_acres > 0 AND abs(mapped_acres - deeded_acres) > greatest(1, 0.1 * deeded_acres)) AS acreage_mismatch,
  count(*) FILTER (WHERE site_address IS NULL) AS missing_address
FROM parcels p GROUP BY county ORDER BY county

CREATE OR REPLACE TABLE pid AS SELECT row_number() OVER () AS id, county, geom, x0, x1, y0, y1 FROM parcels;
CREATE OR REPLACE TABLE cand AS            -- step 1: candidate pairs from bounding boxes only (no geometry in the join)
SELECT a.county, a.id AS ai, b.id AS bi
FROM (SELECT id, county, x0, x1, y0, y1 FROM pid) a JOIN (SELECT id, county, x0, x1, y0, y1 FROM pid) b
  ON a.x0 <= b.x1 AND b.x0 <= a.x1 AND a.y0 <= b.y1 AND b.y0 <= a.y1 AND a.id < b.id
WHERE a.county = b.county
