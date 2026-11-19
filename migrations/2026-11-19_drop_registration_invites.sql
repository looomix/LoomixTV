-- 移除注册邀请码模块：邀请码功能已下线，相关表不再使用。
DROP INDEX IF EXISTS idx_registration_invites_disabled;
DROP TABLE IF EXISTS registration_invites;
