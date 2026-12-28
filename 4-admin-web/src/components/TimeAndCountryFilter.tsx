import { useState, useEffect } from 'react';
import DatePicker, { registerLocale } from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { vi } from "date-fns/locale";
import axios from 'axios';
import countries from 'i18n-iso-countries';
import viLocale from 'i18n-iso-countries/langs/vi.json';
import { useTranslation } from 'react-i18next';

registerLocale("vi", vi);
countries.registerLocale(viLocale);

interface FilterProps {
  onChange: (range: string, startDate: string, endDate: string, country: string) => void;
}

export default function TimeAndCountryFilter({ onChange }: FilterProps) {
  const { t } = useTranslation();
  const [range, setRange] = useState('today');
  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(new Date());
  const [country, setCountry] = useState('all');
  const [countryList, setCountryList] = useState<{code: string, name: string}[]>([]);

  useEffect(() => {
    axios.get('http://localhost:3000/api/admin/countries', {
  headers: { 'x-api-key': 'key_hrm_999999' } // <-- Thêm dòng này
})
      .then(res => {
        const mapped = res.data.map((code: string) => ({
          code: code,
          name: countries.getName(code, 'vi') || code
        }));
        setCountryList(mapped);
      })
      .catch(() => setCountryList([{ code: 'VN', name: 'Việt Nam' }, { code: 'US', name: 'Hoa Kỳ' }]));
  }, []);

  const formatDate = (date: Date | null) => date ? date.toISOString().split('T')[0] : '';

  const triggerChange = (r: string, s: Date | null, e: Date | null, c: string) => {
    if (r !== 'custom') onChange(r, '', '', c);
    else onChange(r, formatDate(s), formatDate(e), c);
  };

  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <select className="time-filter" value={range} onChange={(e) => { setRange(e.target.value); triggerChange(e.target.value, startDate, endDate, country); }}>
        <option value="today">{t('admin.filters.today')}</option>
        <option value="week">{t('admin.filters.week')}</option>
        <option value="month">{t('admin.filters.month')}</option>
        <option value="quarter">{t('admin.filters.quarter')}</option>
        <option value="year">{t('admin.filters.year')}</option>
        <option value="custom">{t('admin.filters.custom')}</option>
      </select>

      <select className="time-filter" value={country} onChange={(e) => { setCountry(e.target.value); triggerChange(range, startDate, endDate, e.target.value); }}>
        <option value="all">{t('admin.filters.all_countries')}</option>
        {countryList.map(c => <option key={c.code} value={c.code}>{c.name}</option>)}
      </select>

      {range === 'custom' && (
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <DatePicker selected={startDate} onChange={(d) => { setStartDate(d); setTimeout(() => triggerChange(range, d, endDate, country), 100); }} selectsStart startDate={startDate} endDate={endDate} locale="vi" className="time-filter" placeholderText={t('admin.filters.from_date')} showMonthDropdown showYearDropdown dropdownMode="select" dateFormat="dd/MM/yyyy" minDate={new Date(2024, 0, 1)} maxDate={new Date(2050, 11, 31)} />
          <span>-</span>
          <DatePicker selected={endDate} onChange={(d) => { setEndDate(d); setTimeout(() => triggerChange(range, startDate, d, country), 100); }} selectsEnd startDate={startDate} endDate={endDate} minDate={startDate || new Date(2024, 0, 1)} maxDate={new Date(2050, 11, 31)} locale="vi" className="time-filter" placeholderText={t('admin.filters.to_date')} showMonthDropdown showYearDropdown dropdownMode="select" dateFormat="dd/MM/yyyy" />
        </div>
      )}
    </div>
  );
}