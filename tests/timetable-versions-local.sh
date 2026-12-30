#!/bin/sh
# Disposable local database: fixture, data, migration, checks.
set -e
cd "$(dirname "$0")/.."
P="psql -q -v ON_ERROR_STOP=1 -h 127.0.0.1 -U postgres"
$P -c 'drop database if exists nippur_tv' -c 'create database nippur_tv'
$P -d nippur_tv <<'SQL'
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
create function public.is_admin() returns boolean language sql as 'select true';
SQL
$P -d nippur_tv -f tests/timetable-versions-fixture.sql -f tests/timetable-versions-data.sql
$P -d nippur_tv -v since="$(date -d '100 days ago' +%F)" -f NIPPUR_TIMETABLE_VERSIONS_DRAFT.sql
$P -d nippur_tv -c 'begin' -f tests/timetable-versions-checks.sql -c 'rollback'
echo 'timetable versions: all checks passed'
