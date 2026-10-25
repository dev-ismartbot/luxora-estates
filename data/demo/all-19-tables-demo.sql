-- FICTIONAL DEMO DATA ONLY. Not real inventory, users, payments or activity.

-- Requires the existing application migrations. Local media files are not embedded.

BEGIN;

DO $$ BEGIN IF current_database() <> 'luxora_estates_local' THEN RAISE EXCEPTION 'Demo data is restricted to database luxora_estates_local'; END IF; END $$;

insert into users (id,name,email,password_hash,role,phone,bio,company,specializations,created_at)
     values ('d0000000-0000-4000-8000-000000000001','Demo Administrator','demo-admin@example.test',null,'admin',null,'Local fixture account.',null,'[]'::jsonb,'2026-10-20T15:15:26.280Z'),
            ('d0000000-0000-4000-8000-000000000002','Aarav Menon','demo-builder-one@example.test',null,'builder','+919800000001','A local sample builder profile.','Banyan House Studio','["Residential design"]'::jsonb,'2026-10-20T15:15:26.280Z'),
            ('d0000000-0000-4000-8000-000000000003','Mira Nair','demo-builder-two@example.test',null,'builder','+919800000002','A local sample builder profile.','Courtyard & Co.','["Urban homes"]'::jsonb,'2026-10-20T15:15:26.280Z'),
            ('d0000000-0000-4000-8000-000000000004','Demo Home Seeker','demo-individual@example.test',null,'individual',null,'Local fixture account.',null,'[]'::jsonb,'2026-10-20T15:15:26.280Z')
     on conflict (id) do nothing;

insert into properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at)
       values ('d1000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002','The Banyan House','A carefully designed local demo property for marketplace previews.','Villa','sale','available','18 Riverside Walk','Bengaluru','India','560001','12.971600','77.594600',4,4,'["Garden","Terrace","Study"]'::jsonb,'fixed','INR','24500000.00','2026-10-20T15:15:26.280Z','2026-10-20T15:15:26.280Z',NULL)
       on conflict (id) do nothing;

insert into properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at)
       values ('d1000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002','The Courtyard Residence','A carefully designed local demo property for marketplace previews.','Apartment','sale','available','7 Marine Drive','Kochi','India','682011','9.967000','76.242000',3,3,'["Waterfront","Balcony","Concierge"]'::jsonb,'fixed','USD','350000.00','2026-10-19T15:15:26.280Z','2026-10-19T15:15:26.280Z',NULL)
       on conflict (id) do nothing;

insert into properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at)
       values ('d1000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000003','Palm House Penthouse','A carefully designed local demo property for marketplace previews.','Penthouse','sale','available','Palm Jumeirah Crescent','Dubai','United Arab Emirates','00000','25.112400','55.139000',4,5,'["Sea view","Private lift","Pool"]'::jsonb,'fixed','AED','2750000.00','2026-10-18T15:15:26.280Z','2026-10-18T15:15:26.280Z',NULL)
       on conflict (id) do nothing;

insert into properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at)
       values ('d1000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000003','Garden House','A carefully designed local demo property for marketplace previews.','Villa','sale','pending','4 Hill View Road','Hyderabad','India','500001','17.385000','78.486700',4,3,'["Garden","Courtyard"]'::jsonb,'fixed','INR','18000000.00','2026-10-17T15:15:26.280Z','2026-10-17T15:15:26.280Z',NULL)
       on conflict (id) do nothing;

insert into properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at)
       values ('d1000000-0000-4000-8000-000000000005','d0000000-0000-4000-8000-000000000002','The Meridian Apartment','A carefully designed local demo property for marketplace previews.','Apartment','sale','deletion_pending','42 Queens Road','Mumbai','India','400001','18.938800','72.835400',3,2,'["Balcony","Gym"]'::jsonb,'fixed','INR','32000000.00','2026-10-16T15:15:26.280Z','2026-10-16T15:15:26.280Z',NULL)
       on conflict (id) do nothing;

insert into properties (id,owner_id,title,description,property_type,listing_type,status,street,city,country,zip,latitude,longitude,bedrooms,bathrooms,features,price_mode,price_currency,price_amount,created_at,updated_at,deleted_at)
       values ('d1000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000003','Courtyard Townhome','A carefully designed local demo property for marketplace previews.','Townhouse','sale','available','6 Park Street','Pune','India','411001','18.520400','73.856700',3,3,'["Courtyard","Solar"]'::jsonb,'fixed','INR','16500000.00','2026-10-15T15:15:26.280Z','2026-10-15T15:15:26.280Z','2026-10-20T15:15:26.280Z')
       on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002/d2000000-0000-4000-8000-000000000001.jpg','image','uploaded','Exterior',0,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002/d2000000-0000-4000-8000-000000000002.jpg','image','uploaded','Exterior',0,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000003/d2000000-0000-4000-8000-000000000003.jpg','image','uploaded','Exterior',0,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000004','d1000000-0000-4000-8000-000000000004','d0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000003/d2000000-0000-4000-8000-000000000004.jpg','image','uploaded','Exterior',0,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000005','d1000000-0000-4000-8000-000000000005','d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002/d2000000-0000-4000-8000-000000000005.jpg','image','uploaded','Exterior',0,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000006','d1000000-0000-4000-8000-000000000006','d0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000003/d2000000-0000-4000-8000-000000000006.jpg','image','uploaded','Exterior',0,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000007',NULL,'d0000000-0000-4000-8000-000000000002','d0000000-0000-4000-8000-000000000002/d2000000-0000-4000-8000-000000000007.jpg','image','uploaded','Profile',NULL,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_media (id,property_id,owner_id,url,kind,upload_status,room_type,display_order,created_at)
       values ('d2000000-0000-4000-8000-000000000008',NULL,'d0000000-0000-4000-8000-000000000003','d0000000-0000-4000-8000-000000000003/d2000000-0000-4000-8000-000000000008.jpg','image','uploaded','Profile',NULL,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

update users set photo_media_id='d2000000-0000-4000-8000-000000000007' where id='d0000000-0000-4000-8000-000000000002' and photo_media_id is null;

update users set photo_media_id='d2000000-0000-4000-8000-000000000008' where id='d0000000-0000-4000-8000-000000000003' and photo_media_id is null;

insert into property_edit_requests (id,requester_id,property_id,prior_state,proposed_state,status,created_at)
     values ('d7000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000001','{"id":"d1000000-0000-4000-8000-000000000001","ownerId":"d0000000-0000-4000-8000-000000000002","title":"The Banyan House","description":"A carefully designed local demo property for marketplace previews.","propertyType":"Apartment","listingType":"sale","status":"available","street":"18 Riverside Walk","city":"Bengaluru","country":"India","zip":"560001","latitude":"12.971600","longitude":"77.594600","bedrooms":4,"bathrooms":4,"features":["Garden","Terrace","Study"],"priceMode":"fixed","priceCurrency":"INR","priceAmount":"24500000.00","priceMinimum":null,"priceMaximum":null,"legacyPriceText":null,"createdAt":"2026-10-20T15:15:26.280Z","updatedAt":"2026-10-20T15:15:26.280Z","deletedAt":null}'::jsonb,'{"title":"The Banyan House — updated details","description":"Updated local demonstration listing proposal.","propertyType":"Villa","listingType":"sale","status":"available","street":"18 Riverside Walk","city":"Bengaluru","country":"India","zip":"560001","latitude":"12.971600","longitude":"77.594600","bedrooms":4,"bathrooms":4,"features":["Garden","Terrace","Study"],"priceMode":"fixed","priceCurrency":"INR","priceAmount":"24500000.00","priceMinimum":null,"priceMaximum":null,"legacyPriceText":null,"mediaIds":["d2000000-0000-4000-8000-000000000001"]}'::jsonb,'pending','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into property_deletion_requests (id,requester_id,property_id,prior_state,reason,status,created_at)
     values ('d8000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000005','{"id":"d1000000-0000-4000-8000-000000000005","ownerId":"d0000000-0000-4000-8000-000000000002","title":"The Meridian Apartment","description":"A carefully designed local demo property for marketplace previews.","propertyType":"Apartment","listingType":"sale","status":"available","street":"42 Queens Road","city":"Mumbai","country":"India","zip":"400001","latitude":"18.938800","longitude":"72.835400","bedrooms":3,"bathrooms":2,"features":["Balcony","Gym"],"priceMode":"fixed","priceCurrency":"INR","priceAmount":"32000000.00","priceMinimum":null,"priceMaximum":null,"legacyPriceText":null,"createdAt":"2026-10-16T15:15:26.280Z","updatedAt":"2026-10-16T15:15:26.280Z","deletedAt":null}'::jsonb,'Local demo deletion request','pending','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into refresh_sessions (token_hash,session_id,user_id,created_at,expires_at,revoked_at)
     values ('c80c7ac7f1cf017f90723d110ae76f8aa9d96114fdea0fe6ca6c7ac720a94164','d9000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000004','2026-10-20T15:15:26.280Z','2026-10-20T15:15:25.280Z','2026-10-20T15:15:26.280Z') on conflict (token_hash) do nothing;

insert into oauth_identities (provider,subject,user_id,created_at) values ('google','local-demo-subject','d0000000-0000-4000-8000-000000000004','2026-10-20T15:15:26.280Z') on conflict (provider,subject) do nothing;

insert into auth_flows (token_hash,kind,browser_hash,payload,expires_at,consumed_at,created_at)
     values ('26d955a64673fe50e4118f0b0710f278216d264077cebeda1b1c416b9ca6d02f','oauth','local-demo-browser','{"fixture":true}'::jsonb,'2026-10-20T15:15:25.280Z','2026-10-20T15:15:26.280Z','2026-10-20T15:15:26.280Z') on conflict (token_hash) do nothing;

insert into subscription_plans (id,name,price,currency,property_limit,duration,active,created_at)
     values ('d3000000-0000-4000-8000-000000000001','LOCAL DEMO ONLY — inactive',1.00,'INR',0,'30 days'::interval,false,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into payment_orders (id,user_id,plan_id,plan_snapshot,charged_amount,charged_currency,status,created_at)
     values ('d4000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000003','d3000000-0000-4000-8000-000000000001','{"fixture":"local-only","notARealPlan":true}'::jsonb,1.00,'INR','demo_fixture','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into verified_payment_events (id,order_id,provider,provider_event_id,provider_payment_id,event_type,successful,received_at,verified_at)
     values ('d5000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000001','local-demo','fixture-event-001','fixture-payment-001','demo_fixture',true,'2026-10-20T15:15:26.280Z','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into entitlement_history (id,user_id,plan_id,source_order_id,source_event_id,source_event_successful,started_at,ended_at,status)
     values ('da000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000003','d3000000-0000-4000-8000-000000000001','d4000000-0000-4000-8000-000000000001','d5000000-0000-4000-8000-000000000001',true,'2026-10-20T15:14:26.280Z','2026-10-20T15:14:56.280Z','ended') on conflict (id) do nothing;

insert into system_settings (key,value,created_at) values ('DEMO_FIXTURE_VERSION','"2026-10-16-step10"'::jsonb,'2026-10-20T15:15:26.280Z') on conflict (key) do nothing;

insert into favorites (id,user_id,property_id,created_at) values ('db000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000004','d1000000-0000-4000-8000-000000000001','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into enquiries (id,property_id,name,phone,email,preferred_date,message,idempotency_key,created_at)
     values ('dc000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','Demo Visitor','+919800000099','demo-visitor@example.test','2027-01-21','Local sample enquiry.','local-demo-enquiry-001','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into appointments (id,property_id,visit_type,date,time,name,phone,email,notes,idempotency_key,created_at)
     values ('dd000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000001','in_person','2027-01-22','16:00:00','Demo Visitor','+919800000099','demo-visitor@example.test','Local sample visit preference.','local-demo-appointment-001','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into newsletter_subscriptions (id,email,idempotency_key,created_at)
     values ('de000000-0000-4000-8000-000000000001','demo-newsletter@example.test','local-demo-newsletter-001','2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into public_form_idempotency (id,form_type,idempotency_key,payload_hash,response_id,response_status,created_at)
     values ('df000000-0000-4000-8000-000000000001','enquiry','local-demo-enquiry-001','54f1bdf4725b9caf7e2ce135f62bad4ea58073ba7393441a207b2486dd3f98f3','dc000000-0000-4000-8000-000000000001',201,'2026-10-20T15:15:26.280Z') on conflict (id) do nothing;

insert into chat_filter_state (conversation_id,user_id,visitor_session_hash,filters,messages,result_history,focus_ids,locality,context_expires_at,created_at)
     values ('d6000000-0000-4000-8000-000000000001','d0000000-0000-4000-8000-000000000004',null,'{"city":"Bengaluru","propertyType":"Villa"}'::jsonb,'[]'::jsonb,'[]'::jsonb,'[]'::jsonb,'{"city":"Bengaluru","country":"India"}'::jsonb,'2026-10-20T15:45:26.280Z','2026-10-20T15:15:26.280Z') on conflict (conversation_id) do nothing;

COMMIT;
