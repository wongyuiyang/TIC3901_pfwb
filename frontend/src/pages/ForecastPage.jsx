import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import './TransactionsPage.css'
import './ForecastPage.css'

function ForecastPage() {
  const [forecast, setForecast] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('http://127.0.0.1:8000/forecast/')
      .then((response) => {
        if (!response.ok) {
          throw new Error('Unable to load the spending forecast.')
        }
        return response.json()
      })
      .then((data) => {
        setForecast(data)
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message)
        setLoading(false)
      })
  }, [])

  const formatMoney = (amount) =>
    new Intl.NumberFormat('en-SG', {
      style: 'currency',
      currency: 'SGD',
    }).format(amount)

  return (
    <div className="transactions-page">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">$</div>
          <span>iSave</span>
        </div>

        <nav>
          <Link to="/Dashboard">Dashboard</Link>
          <Link to="/transactions">Transactions</Link>
          <Link to="/Budget">Budget</Link>
          <Link className="active" to="/forecast">Forecast</Link>
          <Link to="#">Scenarios</Link>
          <Link to="/reminders">Reminders</Link>
        </nav>

        <Link className="logout" to="/">Logout</Link>
      </aside>

      <main className="transactions-content">
        <div className="transactions-header">
          <h1>Spending Forecast</h1>
          <p>Understand your spending trends and estimate future expenses.</p>
        </div>

        {loading && <p>Loading your forecast...</p>}

        {error && (
          <p role="alert">
            {error} Please check that the backend server is running.
          </p>
        )}

        {forecast && (
          <>
            <section>
              <p>
                Demo forecast using DUMMY data
              </p>

              <h2>Predicted Spending of {forecast.forecast_month} is: 
                <strong> {formatMoney(forecast.predicted_spending)}</strong></h2>
              <h1></h1>
              <p>
                Model evaluation MAE: {formatMoney(forecast.mae)}
              </p>
            </section>

            <section>
              <p>Historical monthly expenses from DUMMY data: </p>
              <br />
              <div style={{ width: '100%', height: 320 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={forecast.history}
                    margin={{
                      top: 10,
                      right: 20,
                      left: 20,
                      bottom: 10,
                    }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="month" />
                    <YAxis
                      tickFormatter={(value) =>
                        `$${value.toLocaleString()}`
                      }
                    />
                    <Tooltip
                      formatter={(value) => formatMoney(value)}
                    />
                    <Line
                      type="monotone"
                      dataKey="amount"
                      name="Monthly spending"
                      stroke="#2563eb"
                      strokeWidth={3}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

              <section className="forecast-guide">
                <div className="guide-heading">
                  <p>How the prediction works and what the results mean.</p>
                </div>

                <div className="guide-notice">
                  <strong>DUMMY data:</strong> Uses the total DUMMY transactions from
                  October 2025 to September 2026.
                </div>

                <div className="guide-grid">
                  <article className="guide-card">
                    <h3>How it works?</h3>
                    <p>
                      The model totals expenses for each month, then uses Linear
                      Regression to learn a trend and predict October 2026 spending.
                    </p>
                    <p>
                      The graph shows historical monthly totals; the
                      <strong> $866.04 </strong>
                      figure above is the forecast.
                    </p>
                  </article>

                  <article className="guide-card">
                    <h3>What does MAE mean?</h3>
                    <p>
                      MAE measures the average absolute difference between predicted
                      and actual spending across the last 3 test months.
                    </p>
                    <div className="mae-calculation">
                      <span>Example calculation</span>
                      <strong>
                          <ul>
                            <li>
                              Month 1: Actual $800, predicted $900 →{" "}
                              <strong>$100 error</strong>
                            </li>
                            <li>
                              Month 2: Actual $1,000, predicted $850 →{" "}
                              <strong>$150 error</strong>
                            </li>
                            <li>
                              Month 3: Actual $700, predicted $800 →{" "}
                              <strong>$100 error</strong>
                            </li>
                          </ul>
                      </strong>
                          
                          <p>
                            MAE is the average of these absolute errors:
                          </p>

                            <strong>
                              ($100 + $150 + $100) ÷ 3 = $116.67
                            </strong>


                    </div>
                    <p>
                      In this example, predictions differ from actual spending
                      by an average of $116.67. Our model's actual MAE is{" "}
                      <strong>{formatMoney(forecast.mae)}</strong>, calculated
                      using the last three months of historical data for testing.
                    </p>

                    <p>
                      A lower MAE generally indicates more accurate predictions.
                    </p>
                  </article>
                </div>
              </section>
          </>
        )}
      </main>
    </div>
  )
}

export default ForecastPage