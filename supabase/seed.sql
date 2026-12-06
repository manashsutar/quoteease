-- Seed: starting rate card from the owner price list (Dec 2026). Edit rates in the app.
insert into plywoods (slug,name,warranty_years,sort) values
  ('club_prime','Century Club Prime',30,1),
  ('sainik_bwp','Century Sainik 710 BWP',10,2),
  ('sainik_mr','Century Sainik MR',5,3),
  ('neem_bwp','Neem 710 BWP',10,4),
  ('neem_mr','Neem MR',5,5),
  ('local_mr','Local brand MR',null,6);

insert into rate_cards (name, effective_from, active) values ('Price list Dec 2026','2026-12-01',true);

insert into rates (rate_card_id, plywood_id, item_type, laminate, rate)
select (select id from rate_cards where name='Price list Dec 2026'), p.id, v.item_type, v.laminate, v.rate
from (values
  ('club_prime','cabinet','regular',1950),
  ('club_prime','loft','regular',1050),
  ('club_prime','cabinet','acrylic',2350),
  ('club_prime','loft','acrylic',1250),
  ('club_prime','puja_regular','regular',2000),
  ('club_prime','puja_designed','regular',2300),
  ('club_prime','puja_regular','acrylic',2200),
  ('club_prime','puja_designed','acrylic',2500),
  ('club_prime','tv_regular','regular',1150),
  ('club_prime','tv_designed','regular',1250),
  ('sainik_bwp','cabinet','regular',1850),
  ('sainik_bwp','loft','regular',950),
  ('sainik_bwp','cabinet','acrylic',2250),
  ('sainik_bwp','loft','acrylic',1200),
  ('sainik_bwp','puja_regular','regular',1900),
  ('sainik_bwp','puja_designed','regular',2200),
  ('sainik_bwp','puja_regular','acrylic',2100),
  ('sainik_bwp','puja_designed','acrylic',2400),
  ('sainik_bwp','tv_regular','regular',1100),
  ('sainik_bwp','tv_designed','regular',1200),
  ('sainik_mr','cabinet','regular',1850),
  ('sainik_mr','loft','regular',950),
  ('sainik_mr','cabinet','acrylic',2250),
  ('sainik_mr','loft','acrylic',1200),
  ('sainik_mr','puja_regular','regular',1900),
  ('sainik_mr','puja_designed','regular',2200),
  ('sainik_mr','puja_regular','acrylic',2100),
  ('sainik_mr','puja_designed','acrylic',2400),
  ('sainik_mr','tv_regular','regular',1100),
  ('sainik_mr','tv_designed','regular',1200),
  ('neem_bwp','cabinet','regular',1600),
  ('neem_bwp','loft','regular',900),
  ('neem_bwp','cabinet','acrylic',2000),
  ('neem_bwp','loft','acrylic',1100),
  ('neem_bwp','puja_regular','regular',1700),
  ('neem_bwp','puja_designed','regular',2000),
  ('neem_bwp','puja_regular','acrylic',1900),
  ('neem_bwp','puja_designed','acrylic',2200),
  ('neem_bwp','tv_regular','regular',1000),
  ('neem_bwp','tv_designed','regular',1100),
  ('neem_mr','cabinet','regular',1400),
  ('neem_mr','loft','regular',850),
  ('neem_mr','cabinet','acrylic',1800),
  ('neem_mr','loft','acrylic',1050),
  ('neem_mr','puja_regular','regular',1600),
  ('neem_mr','puja_designed','regular',1800),
  ('neem_mr','puja_regular','acrylic',1800),
  ('neem_mr','puja_designed','acrylic',2000),
  ('neem_mr','tv_regular','regular',850),
  ('neem_mr','tv_designed','regular',1000),
  ('local_mr','cabinet','regular',1400),
  ('local_mr','loft','regular',850),
  ('local_mr','cabinet','acrylic',1800),
  ('local_mr','loft','acrylic',1050),
  ('local_mr','puja_regular','regular',1600),
  ('local_mr','puja_designed','regular',1800),
  ('local_mr','puja_regular','acrylic',1800),
  ('local_mr','puja_designed','acrylic',2000),
  ('local_mr','tv_regular','regular',850),
  ('local_mr','tv_designed','regular',1000)
) as v(slug,item_type,laminate,rate)
join plywoods p on p.slug=v.slug;

insert into discount_tiers (tier, mode, value) values
  ('family','flat',100),('family_friend','flat',75),('friend','flat',50),('standard','flat',0);
