import './input.css'

export default function FormInput({
  label,
  image,
  type = 'text',
  passwordVisible = false,
  ...inputProps
}) {
  return (
    <label className="signup-field">
      <img src={image} alt="" />
      <input
        {...inputProps}
        type={type === 'password' && passwordVisible ? 'text' : type}
        placeholder={label}
        aria-label={label}
        required
        onInvalid={(event) => {
          const input = event.currentTarget
          if (type === 'password' && input.validity.tooShort)
          {
            input.setCustomValidity(
              `Password must be at least ${input.minLength} characters.`,
            )
          }
        }}
        onInput={(event) => event.currentTarget.setCustomValidity('')}
      />
    </label>
  )
}
