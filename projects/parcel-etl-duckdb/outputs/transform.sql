CREATE OR REPLACE TABLE parcels AS
WITH s AS (
  SELECT 'Sheridan' AS county, trim(PIN) AS pin, trim(accountno) AS account, nullif(trim(st_address), '') AS site_address,
         nullif(trim(accttype), '') AS local_class,
         CASE WHEN accttype IN ('Residential', 'Res Vacant Land') THEN 'Residential'
              WHEN accttype IN ('Commercial', 'Com Vacant Land') THEN 'Commercial'
              WHEN accttype IN ('Industrial', 'Ind Vacant Land') THEN 'Industrial'
              WHEN accttype = 'Agricultural' THEN 'Agricultural or rural'
              WHEN accttype = 'Exempt' THEN 'Public or exempt' ELSE 'Other' END AS class,
         CAST(netacres AS DOUBLE) AS deeded_acres, nullif(trim(F_Dist_TID), '') AS jurisdiction, geom
  FROM raw_sheridan
), l AS (
  SELECT 'Laramie' AS county, trim(statepidn) AS pin, trim(accountno) AS account,
         nullif(trim(concat_ws(', ', nullif(trim(site_address1), ''), nullif(trim(site_town), ''))), '') AS site_address,
         nullif(trim(zone_code), '') AS local_class,
         CASE upper(trim(zone_code))
              WHEN 'LU' THEN 'Agricultural or rural'
              WHEN 'URLD' THEN 'Residential' WHEN 'URMD' THEN 'Residential' WHEN 'URHD' THEN 'Residential'
              WHEN 'CB' THEN 'Commercial' WHEN 'NB' THEN 'Commercial' WHEN 'MU' THEN 'Commercial'
              WHEN 'LI' THEN 'Industrial' WHEN 'HI' THEN 'Industrial'
              WHEN 'P' THEN 'Public or exempt' ELSE 'Other' END AS class,
         CAST(net_acres AS DOUBLE) AS deeded_acres, nullif(trim(jurisdiction), '') AS jurisdiction, geom
  FROM raw_laramie
), u AS (SELECT * FROM s UNION ALL SELECT * FROM l)
SELECT county, pin, account, site_address, local_class, class, deeded_acres, jurisdiction,
       ST_IsValid(geom) AS was_valid,
       ST_SetCRS(ST_Transform(ST_MakeValid(geom), 'EPSG:4326', 'EPSG:5070'), 'EPSG:5070') AS geom
FROM u WHERE geom IS NOT NULL
