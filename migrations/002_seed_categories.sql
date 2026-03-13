INSERT INTO categories (key, label, emoji, color, is_system, sort_order) VALUES
  ('food',          'Харчування',         '🍔', '#f59e0b', true, 1),
  ('transport',     'Транспорт',   '🚗', '#3b82f6', true, 2),
  ('housing',       'Житло',       '🏠', '#8b5cf6', true, 3),
  ('health',        'Здоров''я',   '💊', '#10b981', true, 4),
  ('entertainment', 'Розваги',     '🎬', '#ec4899', true, 5),
  ('shopping',      'Шопінг',      '🛒', '#f97316', true, 6),
  ('travel',        'Подорожі',    '✈️', '#06b6d4', true, 7),
  ('utilities',     'Комунальні',  '💡', '#84cc16', true, 8),
  ('subscriptions', 'Підписки',    '📱', '#a855f7', true, 9),
  ('transfer',      'Переказ',     '💸', '#64748b', true, 10),
  ('other',         'Інше',        '❓', '#6b7280', true, 11),
  ('internal_conversion', 'Конвертація', '🔄', '#334155', true, 99),
  ('internal_savings',    'Накопичення', '🏦', '#334155', true, 99),
  ('refund',              'Повернення',  '↩️', '#15803d', true, 99)
ON CONFLICT (key) DO NOTHING;
