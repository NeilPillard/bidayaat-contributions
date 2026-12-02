export function internationalPhone(value=''){
 if(typeof value!=='string')throw new Error('Enter a phone number with its country code.');
 if(!value.trim())return '';
 const phone=value.trim().replace(/[\s().-]/g,'');
 if(!/^\+[1-9]\d{6,14}$/.test(phone))throw new Error('Include the country code, for example +974 5555 1234 (7–15 digits).');
 return phone;
}
