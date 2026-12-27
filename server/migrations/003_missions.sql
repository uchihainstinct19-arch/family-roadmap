-- Milestones keep the order they were added in.
alter table mission_milestone add seq bigint generated always as identity;
create index mission_of_family on mission (family_id);
create index mission_of_owner on mission (owner_user_id);
create index milestone_of_mission on mission_milestone (mission_id, seq);
