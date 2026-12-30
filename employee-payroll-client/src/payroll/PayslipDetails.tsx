import type { Payslip } from '../api/types.ts'
import { formatMoney, formatMonth } from '../utils/format.ts'

/** Shows the amounts exactly as the API calculated them. Nothing is added up here. */
export function PayslipDetails({ payslip }: { payslip: Payslip }) {
  return (
    <article className="payslip" aria-labelledby="payslip-employee">
      <header>
        <h2 id="payslip-employee">{payslip.employeeName}</h2>
        {/* A status, so screen readers hear that the payslip for the chosen month has arrived. */}
        <p role="status">Payslip for {formatMonth(payslip.month)}</p>
      </header>
      <table>
        <caption>Earnings</caption>
        <tbody>
          <AmountRow name="Base salary" amount={payslip.baseSalary} />
          {payslip.allowances.map(({ name, amount }, index) => (
            <AmountRow key={index} name={name} amount={amount} />
          ))}
          <AmountRow name="Total allowances" amount={payslip.totalAllowances} variant="subtotal" />
          <AmountRow name="Gross salary" amount={payslip.grossSalary} variant="total" />
        </tbody>
      </table>
      <table>
        <caption>Deductions</caption>
        <tbody>
          <AmountRow name="Income tax" amount={payslip.incomeTax} />
          <AmountRow name="Social insurance" amount={payslip.socialInsurance} />
          {payslip.otherDeductions.map(({ name, amount }, index) => (
            <AmountRow key={index} name={name} amount={amount} />
          ))}
          <AmountRow name="Total other deductions" amount={payslip.totalOtherDeductions} variant="subtotal" />
        </tbody>
      </table>
      <p className="net-salary">
        <span>Net salary</span> <span>{formatMoney(payslip.netSalary)}</span>
      </p>
    </article>
  )
}

interface AmountRowProps {
  name: string
  amount: number
  variant?: 'subtotal' | 'total'
}

function AmountRow({ name, amount, variant }: AmountRowProps) {
  return (
    <tr className={variant}>
      <th scope="row">{name}</th>
      <td>{formatMoney(amount)}</td>
    </tr>
  )
}
