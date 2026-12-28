import { useState } from 'react';
import DatePicker, { registerLocale } from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";
import { vi } from "date-fns/locale";
registerLocale("vi", vi);

interface TimeFilterProps {
  onChange: (range: string, startDate: string, endDate: string) => void;
}

export default function TimeFilter({ onChange }: TimeFilterProps) {
  const [range, setRange] = useState('today');
  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(new Date());

  const formatDate = (date: Date | null) => date ? date.toISOString().split('T')[0] : '';

  const handleRangeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newRange = e.target.value;
    setRange(newRange);
    if (newRange !== 'custom') {
      onChange(newRange, '', '');
    } else {
      onChange(newRange, formatDate(startDate), formatDate(endDate));
    }
  };

  const handleDateChange = () => {
    if (range === 'custom') {
      onChange(range, formatDate(startDate), formatDate(endDate));
    }
  };

  return (
    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
      <select className="time-filter" value={range} onChange={handleRangeChange}>
        <option value="today">Hôm nay</option>
        <option value="week">Tuần này</option>
        <option value="month">Tháng này</option>
        <option value="quarter">Quý này</option>
        <option value="year">Năm nay</option>
        <option value="custom">Tùy chọn</option>
      </select>

      {range === 'custom' && (
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <DatePicker 
            selected={startDate} 
            onChange={(date) => { setStartDate(date); setTimeout(handleDateChange, 100); }} 
            selectsStart 
            startDate={startDate} 
            endDate={endDate} 
            locale="vi" 
            className="time-filter" 
            placeholderText="Từ ngày" 
            showMonthDropdown 
            showYearDropdown   
            dropdownMode="select"
            dateFormat="dd/MM/yyyy"
            minDate={new Date(2024, 0, 1)}
            maxDate={new Date(2050, 31)}
          />
          <span>-</span>
          <DatePicker 
            selected={endDate} 
            onChange={(date) => { setEndDate(date); setTimeout(handleDateChange, 100); }} 
            selectsEnd 
            startDate={startDate} 
            endDate={endDate} 
            minDate={startDate || new Date(2024, 0, 1)}
            maxDate={new Date(2050, 11, 31)}
            locale="vi" 
            className="time-filter" 
            placeholderText="Đến ngày" 
            showMonthDropdown
            showYearDropdown
            dropdownMode="select"
            dateFormat="dd/MM/yyyy"
          />
        </div>
      )}
    </div>
  );
}