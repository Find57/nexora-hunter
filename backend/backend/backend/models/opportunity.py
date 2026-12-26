from sqlalchemy import Column, Integer, String, Text
from sqlalchemy import Float, DateTime
from sqlalchemy.sql import func

from database import Base


class Opportunity(Base):
    __tablename__ = "opportunities"

    id = Column(Integer, primary_key=True, index=True)

    company_name = Column(String(255))
    project_title = Column(String(500))
    technology_category = Column(String(150))

    project_description = Column(Text)
    source_url = Column(Text)
    contact_email = Column(String(255))

    estimated_budget = Column(Float, nullable=True)
    feasibility_score = Column(Float, nullable=True)
    revenue_potential = Column(Float, nullable=True)

    status = Column(String(50), default="detected")

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )
